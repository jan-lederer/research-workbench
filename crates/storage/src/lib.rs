use research_domain::*;
use rusqlite::{params, Connection, OptionalExtension, Transaction};
use serde::{de::DeserializeOwned, Serialize};
use std::path::Path;

pub struct Store {
    conn: Connection,
}
fn db(error: impl std::fmt::Display) -> Error {
    Error::Storage(error.to_string())
}

impl Store {
    pub fn open(path: impl AsRef<Path>) -> Result<Self> {
        Self::from_connection(Connection::open(path).map_err(db)?)
    }
    pub fn memory() -> Result<Self> {
        Self::from_connection(Connection::open_in_memory().map_err(db)?)
    }
    fn from_connection(conn: Connection) -> Result<Self> {
        conn.busy_timeout(std::time::Duration::from_secs(5))
            .map_err(db)?;
        conn.execute_batch("PRAGMA foreign_keys = ON;")
            .map_err(db)?;
        let version: u32 = conn
            .query_row("PRAGMA user_version", [], |r| r.get(0))
            .map_err(db)?;
        if version > 1 {
            return Err(Error::Storage(
                "Database was created by a newer application".into(),
            ));
        }
        if version == 0 {
            conn.execute_batch(include_str!("schema.sql")).map_err(db)?;
        }
        Ok(Self { conn })
    }
    pub fn snapshot(&self) -> Result<Snapshot> {
        Ok(Snapshot {
            version: 1,
            references: self.read_all("refs")?,
            collections: self.read_all("collections")?,
            knowledge: self.read_all("knowledge")?,
            tasks: self.read_all("tasks")?,
        })
    }
    fn read_all<T: DeserializeOwned>(&self, table: &str) -> Result<Vec<T>> {
        let mut statement = self
            .conn
            .prepare(&format!("SELECT data FROM {table} ORDER BY rowid"))
            .map_err(db)?;
        let rows = statement
            .query_map([], |row| row.get::<_, String>(0))
            .map_err(db)?;
        rows.map(|row| serde_json::from_str(&row.map_err(db)?).map_err(db))
            .collect()
    }
    pub fn save_reference(&mut self, mut item: Reference) -> Result<Reference> {
        item.validate()?;
        let tx = self.conn.transaction().map_err(db)?;
        write_reference(&tx, &mut item)?;
        tx.commit().map_err(db)?;
        Ok(item)
    }
    pub fn save_collection(&mut self, mut item: Collection) -> Result<Collection> {
        let tx = self.conn.transaction().map_err(db)?;
        write_collection(&tx, &mut item)?;
        tx.commit().map_err(db)?;
        Ok(item)
    }
    pub fn save_knowledge(&mut self, mut item: KnowledgeItem) -> Result<KnowledgeItem> {
        let tx = self.conn.transaction().map_err(db)?;
        write_knowledge(&tx, &mut item)?;
        tx.commit().map_err(db)?;
        Ok(item)
    }
    pub fn save_task(&mut self, mut item: Task) -> Result<Task> {
        let tx = self.conn.transaction().map_err(db)?;
        write_task(&tx, &mut item)?;
        tx.commit().map_err(db)?;
        Ok(item)
    }
    pub fn import_references(&mut self, mut items: Vec<Reference>) -> Result<Vec<Reference>> {
        if items.len() > 10_000 {
            return Err(Error::Validation("Import limit is 10,000 records".into()));
        }
        let tx = self.conn.transaction().map_err(db)?;
        for item in &mut items {
            item.validate()?;
            write_reference(&tx, item)?;
        }
        tx.commit().map_err(db)?;
        Ok(items)
    }
    /// Restore only into an empty library. Never replace existing research silently.
    pub fn restore(&mut self, mut snapshot: Snapshot) -> Result<()> {
        if snapshot.version != 1 {
            return Err(Error::Validation("Unsupported snapshot version".into()));
        }
        if snapshot.references.len()
            + snapshot.collections.len()
            + snapshot.knowledge.len()
            + snapshot.tasks.len()
            > 10_000
        {
            return Err(Error::Validation("Snapshot limit is 10,000 records".into()));
        }
        let tx = self.conn.transaction().map_err(db)?;
        let count: i64 = tx.query_row("SELECT (SELECT count(*) FROM refs) + (SELECT count(*) FROM collections) + (SELECT count(*) FROM knowledge) + (SELECT count(*) FROM tasks)", [], |r| r.get(0)).map_err(db)?;
        if count != 0 {
            return Err(Error::Validation(
                "Restore requires an empty library. Export your existing research first.".into(),
            ));
        }
        // Topological insertion rejects both cycles and unknown parents.
        while !snapshot.collections.is_empty() {
            let mut next = vec![];
            let mut progress = false;
            for mut collection in snapshot.collections {
                let ready = match &collection.parent_id {
                    None => true,
                    Some(parent) => exists(&tx, "collections", parent)?,
                };
                if ready {
                    collection.revision = 0;
                    write_collection(&tx, &mut collection)?;
                    progress = true;
                } else {
                    next.push(collection);
                }
            }
            if !progress {
                return Err(Error::Validation(
                    "Snapshot contains a cyclic or missing collection parent".into(),
                ));
            }
            snapshot.collections = next;
        }
        for mut item in snapshot.references {
            item.revision = 0;
            item.validate()?;
            write_reference(&tx, &mut item)?;
        }
        for mut item in snapshot.knowledge {
            item.revision = 0;
            write_knowledge(&tx, &mut item)?;
        }
        for mut item in snapshot.tasks {
            item.revision = 0;
            write_task(&tx, &mut item)?;
        }
        tx.commit().map_err(db)
    }
}

fn exists(tx: &Transaction<'_>, table: &str, id: &str) -> Result<bool> {
    tx.query_row(
        &format!("SELECT EXISTS(SELECT 1 FROM {table} WHERE id=?1)"),
        [id],
        |r| r.get(0),
    )
    .map_err(db)
}
fn next_revision(tx: &Transaction<'_>, table: &str, id: &str, revision: u64) -> Result<u64> {
    let old: Option<u64> = tx
        .query_row(
            &format!("SELECT revision FROM {table} WHERE id=?1"),
            [id],
            |r| r.get(0),
        )
        .optional()
        .map_err(db)?;
    match old {
        Some(old) if old != revision => Err(Error::Conflict),
        None if revision != 0 => Err(Error::NotFound(id.into())),
        _ => revision
            .checked_add(1)
            .filter(|v| *v <= i64::MAX as u64)
            .ok_or(Error::Conflict),
    }
}
fn json(value: &impl Serialize) -> Result<String> {
    serde_json::to_string(value).map_err(db)
}
fn write_reference(tx: &Transaction<'_>, item: &mut Reference) -> Result<()> {
    item.revision = next_revision(tx, "refs", &item.id, item.revision)?;
    tx.execute("INSERT INTO refs(id,revision,trashed,data) VALUES (?1,?2,?3,?4) ON CONFLICT(id) DO UPDATE SET revision=excluded.revision,trashed=excluded.trashed,data=excluded.data",
        params![item.id, item.revision, item.trashed, json(item)?]).map_err(db)?;
    memberships(
        tx,
        "ref_collections",
        "reference_id",
        &item.id,
        &item.collection_ids,
    )
}
fn write_collection(tx: &Transaction<'_>, item: &mut Collection) -> Result<()> {
    validate_id(&item.id)?;
    required(&item.name, "Collection name")?;
    let mut parent = item.parent_id.clone();
    let mut visited = std::collections::HashSet::new();
    visited.insert(item.id.clone());
    while let Some(id) = parent {
        validate_id(&id)?;
        if !visited.insert(id.clone()) {
            return Err(Error::Validation(
                "Collection hierarchy cannot contain a cycle".into(),
            ));
        }
        let record: Option<Option<String>> = tx
            .query_row(
                "SELECT parent_id FROM collections WHERE id=?1",
                [&id],
                |r| r.get(0),
            )
            .optional()
            .map_err(db)?;
        parent = record.ok_or_else(|| Error::NotFound(id.clone()))?;
    }
    item.revision = next_revision(tx, "collections", &item.id, item.revision)?;
    tx.execute("INSERT INTO collections(id,revision,parent_id,data) VALUES (?1,?2,?3,?4) ON CONFLICT(id) DO UPDATE SET revision=excluded.revision,parent_id=excluded.parent_id,data=excluded.data",
        params![item.id, item.revision, item.parent_id, json(item)?]).map_err(db)?;
    Ok(())
}
fn memberships(
    tx: &Transaction<'_>,
    table: &str,
    column: &str,
    id: &str,
    collections: &[String],
) -> Result<()> {
    tx.execute(&format!("DELETE FROM {table} WHERE {column}=?1"), [id])
        .map_err(db)?;
    for collection in collections {
        validate_id(collection)?;
        tx.execute(
            &format!("INSERT OR IGNORE INTO {table}({column},collection_id) VALUES (?1,?2)"),
            params![id, collection],
        )
        .map_err(db)?;
    }
    Ok(())
}
fn write_knowledge(tx: &Transaction<'_>, item: &mut KnowledgeItem) -> Result<()> {
    validate_id(&item.id)?;
    required(&item.title, "Knowledge title")?;
    required(&item.text, "Knowledge text")?;
    item.revision = next_revision(tx, "knowledge", &item.id, item.revision)?;
    tx.execute("INSERT INTO knowledge(id,revision,reference_id,data) VALUES (?1,?2,?3,?4) ON CONFLICT(id) DO UPDATE SET revision=excluded.revision,reference_id=excluded.reference_id,data=excluded.data",
        params![item.id, item.revision, item.reference_id, json(item)?]).map_err(db)?;
    memberships(
        tx,
        "knowledge_collections",
        "knowledge_id",
        &item.id,
        &item.collection_ids,
    )
}
fn write_task(tx: &Transaction<'_>, item: &mut Task) -> Result<()> {
    validate_task(item)?;
    item.revision = next_revision(tx, "tasks", &item.id, item.revision)?;
    tx.execute("INSERT INTO tasks(id,revision,reference_id,data) VALUES (?1,?2,?3,?4) ON CONFLICT(id) DO UPDATE SET revision=excluded.revision,reference_id=excluded.reference_id,data=excluded.data",
        params![item.id, item.revision, item.reference_id, json(item)?]).map_err(db)?;
    Ok(())
}

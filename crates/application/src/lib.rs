use research_domain::*;
use research_interchange::{ExportReport, Format, ImportReport};
use research_storage::Store;
use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;
use std::path::Path;

pub struct Library {
    store: Store,
}
#[derive(Debug, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", default)]
pub struct ReferenceQuery {
    pub text: String,
    pub collection_id: Option<String>,
    pub tag: Option<String>,
    pub trashed: bool,
}

impl Library {
    pub fn open(path: impl AsRef<Path>) -> Result<Self> {
        Ok(Self {
            store: Store::open(path)?,
        })
    }
    pub fn memory() -> Result<Self> {
        Ok(Self {
            store: Store::memory()?,
        })
    }
    pub fn snapshot(&self) -> Result<Snapshot> {
        self.store.snapshot()
    }
    pub fn references(&self, query: ReferenceQuery) -> Result<Vec<Reference>> {
        let snapshot = self.store.snapshot()?;
        let terms: Vec<String> = query
            .text
            .split_whitespace()
            .map(str::to_lowercase)
            .collect();
        let mut items: Vec<_> = snapshot
            .references
            .into_iter()
            .filter(|item| {
                if item.trashed != query.trashed {
                    return false;
                }
                if query
                    .collection_id
                    .as_ref()
                    .is_some_and(|id| !item.collection_ids.contains(id))
                {
                    return false;
                }
                if query
                    .tag
                    .as_ref()
                    .is_some_and(|tag| !item.tags.contains(tag))
                {
                    return false;
                }
                let notes = snapshot
                    .knowledge
                    .iter()
                    .filter(|k| k.reference_id.as_ref() == Some(&item.id))
                    .map(|k| format!("{} {}", k.title, k.text))
                    .collect::<Vec<_>>()
                    .join(" ");
                let text = format!(
                    "{} {} {} {} {} {} {} {} {}",
                    item.title,
                    item.year.map(|y| y.to_string()).unwrap_or_default(),
                    serde_json::to_string(&item.creators).unwrap_or_default(),
                    item.tags.join(" "),
                    item.abstract_text,
                    serde_json::to_string(&item.fields).unwrap_or_default(),
                    notes,
                    item.doi,
                    item.url
                )
                .to_lowercase();
                terms.iter().all(|term| text.contains(term))
            })
            .collect();
        items.sort_by_key(|item| item.title.to_lowercase());
        Ok(items)
    }
    pub fn save_reference(&mut self, item: Reference) -> Result<Reference> {
        self.store.save_reference(item)
    }
    pub fn save_collection(&mut self, item: Collection) -> Result<Collection> {
        self.store.save_collection(item)
    }
    pub fn save_knowledge(&mut self, item: KnowledgeItem) -> Result<KnowledgeItem> {
        self.store.save_knowledge(item)
    }
    pub fn save_task(&mut self, item: Task) -> Result<Task> {
        self.store.save_task(item)
    }
    pub fn import_references(&mut self, text: &str, format: Format) -> Result<ImportReport> {
        let mut report = research_interchange::import(text, format)?;
        report.references = self.store.import_references(report.references)?;
        Ok(report)
    }
    pub fn export_references(&self, ids: &[String], format: Format) -> Result<ExportReport> {
        if matches!(format, Format::Snapshot) {
            let snapshot = self.snapshot()?;
            if snapshot.references.len()
                + snapshot.collections.len()
                + snapshot.knowledge.len()
                + snapshot.tasks.len()
                > 10_000
            {
                return Err(Error::Validation("This library exceeds the snapshot restore limit of 10,000 records. Back up the SQLite database directly.".into()));
            }
            let text = serde_json::to_string_pretty(&snapshot)
                .map_err(|e| Error::Storage(e.to_string()))?;
            research_interchange::check_size(&text)?;
            return Ok(ExportReport { text,
                warnings: vec!["Snapshot contains this entire library, including trash, collections, knowledge and tasks. Attachments are not implemented.".into()] });
        }
        let snapshot = self.snapshot()?;
        for id in ids {
            if !snapshot.references.iter().any(|item| &item.id == id) {
                return Err(Error::NotFound(id.clone()));
            }
        }
        let items: Vec<_> = snapshot
            .references
            .into_iter()
            .filter(|item| !item.trashed && (ids.is_empty() || ids.contains(&item.id)))
            .collect();
        research_interchange::export(&items, format)
    }
    pub fn restore_snapshot(&mut self, text: &str) -> Result<()> {
        research_interchange::check_size(text)?;
        let snapshot: Snapshot =
            serde_json::from_str(text).map_err(|e| Error::Import(e.to_string()))?;
        self.store.restore(snapshot)
    }
    pub fn duplicates(&self) -> Result<Vec<Vec<String>>> {
        let mut groups: BTreeMap<String, Vec<String>> = BTreeMap::new();
        for item in self
            .snapshot()?
            .references
            .into_iter()
            .filter(|i| !i.trashed)
        {
            let doi = item
                .doi
                .trim()
                .to_lowercase()
                .trim_start_matches("https://doi.org/")
                .trim_start_matches("http://doi.org/")
                .trim_start_matches("doi:")
                .trim()
                .to_string();
            let key = if doi.is_empty() {
                format!(
                    "title:{}:{}",
                    item.title
                        .split_whitespace()
                        .collect::<Vec<_>>()
                        .join(" ")
                        .to_lowercase(),
                    item.year.map(|y| y.to_string()).unwrap_or_default()
                )
            } else {
                format!("doi:{doi}")
            };
            groups.entry(key).or_default().push(item.id);
        }
        Ok(groups
            .into_values()
            .filter(|items| items.len() > 1)
            .collect())
    }
}

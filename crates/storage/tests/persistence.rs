use research_domain::*;
use research_storage::Store;

fn collection(name: &str, parent: Option<String>) -> Collection {
    Collection {
        id: new_id(),
        revision: 0,
        name: name.into(),
        parent_id: parent,
    }
}

#[test]
fn edits_survive_reopening_and_stale_revisions_are_rejected() {
    let dir = tempfile::tempdir().unwrap();
    let path = dir.path().join("library.sqlite3");
    let mut store = Store::open(&path).unwrap();
    let saved = store
        .save_reference(Reference::new("Persistent research"))
        .unwrap();
    assert_eq!(saved.revision, 1);
    let mut edited = saved.clone();
    edited.title = "Edited research".into();
    let edited = store.save_reference(edited).unwrap();
    assert_eq!(edited.revision, 2);
    assert!(matches!(store.save_reference(saved), Err(Error::Conflict)));
    drop(store);
    let reopened = Store::open(path).unwrap();
    assert_eq!(
        reopened.snapshot().unwrap().references[0].title,
        "Edited research"
    );
}
#[test]
fn cyclic_hierarchies_and_dangling_links_do_not_commit() {
    let mut store = Store::memory().unwrap();
    let mut parent = store.save_collection(collection("Parent", None)).unwrap();
    let child = store
        .save_collection(collection("Child", Some(parent.id.clone())))
        .unwrap();
    parent.parent_id = Some(child.id.clone());
    assert!(store.save_collection(parent).is_err());
    assert!(store.snapshot().unwrap().collections[0].parent_id.is_none());
    let mut reference = Reference::new("Missing collection");
    reference.collection_ids.push(new_id());
    assert!(store.save_reference(reference).is_err());
    assert!(store.snapshot().unwrap().references.is_empty());
    let task = Task {
        id: new_id(),
        revision: 0,
        reference_id: Some(new_id()),
        title: "Invalid link".into(),
        task_type: "read".into(),
        due_date: None,
        priority: 1,
        status: TaskStatus::Todo,
    };
    assert!(store.save_task(task).is_err());
    assert!(store.snapshot().unwrap().tasks.is_empty());
}
#[test]
fn failed_import_is_atomic() {
    let mut store = Store::memory().unwrap();
    let mut invalid = Reference::new("Will fail");
    invalid.collection_ids.push(new_id());
    assert!(store
        .import_references(vec![Reference::new("Must roll back"), invalid])
        .is_err());
    assert!(store.snapshot().unwrap().references.is_empty());
}
#[test]
fn snapshots_restore_unordered_hierarchy_and_all_linked_records() {
    let mut store = Store::memory().unwrap();
    let parent = store.save_collection(collection("Parent", None)).unwrap();
    let child = store
        .save_collection(collection("Child", Some(parent.id)))
        .unwrap();
    let mut reference = Reference::new("Linked source");
    reference.collection_ids.push(child.id.clone());
    let reference = store.save_reference(reference).unwrap();
    store
        .save_knowledge(KnowledgeItem {
            id: new_id(),
            revision: 0,
            reference_id: Some(reference.id.clone()),
            kind: KnowledgeKind::Quotation,
            title: "Quote".into(),
            text: "An insight".into(),
            locator: "p. 12".into(),
            collection_ids: vec![child.id],
        })
        .unwrap();
    store
        .save_task(Task {
            id: new_id(),
            revision: 0,
            reference_id: Some(reference.id),
            title: "Review".into(),
            task_type: "evaluate".into(),
            due_date: Some("2026-11-02".into()),
            priority: 2,
            status: TaskStatus::Doing,
        })
        .unwrap();
    let mut snapshot = store.snapshot().unwrap();
    snapshot.collections.reverse();
    let mut restored = Store::memory().unwrap();
    restored.restore(snapshot.clone()).unwrap();
    let data = restored.snapshot().unwrap();
    assert_eq!(data.references.len(), 1);
    assert_eq!(data.collections.len(), 2);
    assert_eq!(data.knowledge[0].locator, "p. 12");
    assert_eq!(data.tasks[0].status, TaskStatus::Doing);
    assert!(restored.restore(snapshot).is_err());
    assert_eq!(restored.snapshot().unwrap().references.len(), 1);
}
#[test]
fn failed_restore_rolls_back_every_table() {
    let mut store = Store::memory().unwrap();
    let snapshot = Snapshot {
        version: 1,
        references: vec![Reference::new("Rollback")],
        collections: vec![collection("Created first", None)],
        knowledge: vec![],
        tasks: vec![Task {
            id: new_id(),
            revision: 0,
            reference_id: Some(new_id()),
            title: "Orphan".into(),
            task_type: "read".into(),
            due_date: None,
            priority: 1,
            status: TaskStatus::Todo,
        }],
    };
    assert!(store.restore(snapshot).is_err());
    let data = store.snapshot().unwrap();
    assert!(data.references.is_empty());
    assert!(data.collections.is_empty());
}

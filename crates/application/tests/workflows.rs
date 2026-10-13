use research_application::*;
use research_domain::*;
use research_interchange::Format;

#[test]
fn research_journey_search_trash_duplicates_and_backup() {
    let mut library = Library::memory().unwrap();
    let collection = library
        .save_collection(Collection {
            id: new_id(),
            revision: 0,
            name: "Thesis".into(),
            parent_id: None,
        })
        .unwrap();
    let mut item = Reference::new("A foundational source");
    item.doi = "10.1234/research".into();
    item.tags = vec!["methods".into()];
    item.collection_ids = vec![collection.id.clone()];
    let mut saved = library.save_reference(item).unwrap();
    library
        .save_knowledge(KnowledgeItem {
            id: new_id(),
            revision: 0,
            reference_id: Some(saved.id.clone()),
            kind: KnowledgeKind::Summary,
            title: "An insight".into(),
            text: "Distinctive evidence".into(),
            locator: "p. 42".into(),
            collection_ids: vec![collection.id.clone()],
        })
        .unwrap();
    let result = library
        .references(ReferenceQuery {
            text: "distinctive methods".into(),
            collection_id: Some(collection.id),
            ..Default::default()
        })
        .unwrap();
    assert_eq!(result.len(), 1);
    assert_eq!(
        library
            .references(ReferenceQuery {
                text: "10.1234/research".into(),
                ..Default::default()
            })
            .unwrap()
            .len(),
        1
    );
    let import =
        r#"[{"type":"book","title":"Different title","DOI":"https://doi.org/10.1234/research"}]"#;
    library.import_references(import, Format::CslJson).unwrap();
    assert_eq!(library.duplicates().unwrap().len(), 1);
    saved.trashed = true;
    library.save_reference(saved).unwrap();
    assert_eq!(
        library.references(ReferenceQuery::default()).unwrap().len(),
        1
    );
    assert_eq!(
        library
            .references(ReferenceQuery {
                trashed: true,
                ..Default::default()
            })
            .unwrap()
            .len(),
        1
    );
    assert!(library.duplicates().unwrap().is_empty());
    let backup = library.export_references(&[], Format::Snapshot).unwrap();
    let mut restored = Library::memory().unwrap();
    restored.restore_snapshot(&backup.text).unwrap();
    assert_eq!(restored.snapshot().unwrap().references.len(), 2);
    assert_eq!(restored.snapshot().unwrap().knowledge[0].locator, "p. 42");
    let exported = restored.export_references(&[], Format::CslJson).unwrap();
    assert!(!exported.text.contains("foundational"));
}
#[test]
fn import_validation_happens_before_any_persistence() {
    let mut library = Library::memory().unwrap();
    let input = r#"[{"type":"book","title":"Valid first"},{"type":"book","title":""}]"#;
    assert!(library.import_references(input, Format::CslJson).is_err());
    assert!(library.snapshot().unwrap().references.is_empty());
}

#[test]
fn snapshot_export_does_not_offer_an_unrestorable_file() {
    let mut library = Library::memory().unwrap();
    let mut item = Reference::new("Large native record");
    item.abstract_text = "x".repeat(research_interchange::MAX_IMPORT_BYTES);
    library.save_reference(item).unwrap();
    assert!(library.export_references(&[], Format::Snapshot).is_err());
    assert_eq!(library.snapshot().unwrap().references.len(), 1);
}

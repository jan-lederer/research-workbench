use research_domain::*;

#[test]
fn unicode_and_corporate_creators_are_valid() {
    let mut item = Reference::new("研究 · Über das Lernen");
    item.creators.push(Creator {
        family: String::new(),
        given: String::new(),
        literal: "世界保健機関".into(),
        role: "author".into(),
        fields: Default::default(),
    });
    assert!(item.validate().is_ok());
}
#[test]
fn invalid_reference_records_are_rejected() {
    let mut item = Reference::new("   ");
    assert!(item.validate().is_err());
    item.title = "A title".into();
    item.year = Some(10_000);
    assert!(item.validate().is_err());
    item.year = None;
    item.id = "not-a-uuid".into();
    assert!(item.validate().is_err());
    item.id = new_id();
    item.creators.push(Creator {
        given: "Only given".into(),
        family: "".into(),
        literal: "".into(),
        role: "author".into(),
        fields: Default::default(),
    });
    assert!(item.validate().is_err());
    item.creators.clear();
    item.creators.push(Creator {
        given: "".into(),
        family: "Researcher".into(),
        literal: "".into(),
        role: "title".into(),
        fields: Default::default(),
    });
    assert!(item.validate().is_err());
}
#[test]
fn date_and_priority_validation_are_calendar_aware() {
    let mut task = Task {
        id: new_id(),
        revision: 0,
        reference_id: None,
        title: "Read".into(),
        task_type: "read".into(),
        due_date: Some("2024-02-29".into()),
        priority: 3,
        status: TaskStatus::Todo,
    };
    assert!(validate_task(&task).is_ok());
    task.due_date = Some("2025-02-29".into());
    assert!(validate_task(&task).is_err());
    task.due_date = Some("2026-2-01".into());
    assert!(validate_task(&task).is_err());
    task.due_date = None;
    task.priority = 4;
    assert!(validate_task(&task).is_err());
}

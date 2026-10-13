use research_interchange::{export, import, Format};
use serde_json::Value;

#[test]
fn creator_attributes_follow_the_correct_creator_after_removal_and_rename() {
    let input = r#"[{"type":"book","title":"Research","author":[{"family":"First","suffix":"Jr."},{"family":"Second","non-dropping-particle":"de"}]}]"#;
    let mut item = import(input, Format::CslJson).unwrap().references.remove(0);
    item.creators.remove(0);
    item.creators[0].family = "Renamed".into();
    let output: Value =
        serde_json::from_str(&export(&[item], Format::CslJson).unwrap().text).unwrap();
    assert_eq!(output[0]["author"][0]["family"], "Renamed");
    assert_eq!(output[0]["author"][0]["non-dropping-particle"], "de");
    assert!(output[0]["author"][0].get("suffix").is_none());
}

#[test]
fn unmapped_ris_types_are_retained_on_export() {
    let input = "TY  - VIDEO\nTI  - Source footage\nER  - \n";
    let items = import(input, Format::Ris).unwrap().references;
    assert!(export(&items, Format::Ris)
        .unwrap()
        .text
        .contains("TY  - VIDEO"));
}

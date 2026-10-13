use research_domain::*;
use research_interchange::*;
use serde_json::{json, Value};

#[test]
fn csl_roundtrip_retains_unknown_fields_full_dates_and_creator_attributes() {
    let input = json!([{"id":"source-id","type":"article-journal","title":"Über learning", "author":[{"family":"García", "given":"Ana", "suffix":"Jr.","non-dropping-particle":"de"}], "issued":{"date-parts":[[2026,10,13]]},"container-title":"Research", "custom":{"a":[1,2]}, "DOI":"10.1234/test"}]).to_string();
    let report = import(&input, Format::CslJson).unwrap();
    let exported: Value =
        serde_json::from_str(&export(&report.references, Format::CslJson).unwrap().text).unwrap();
    assert_eq!(exported[0]["custom"], json!({"a":[1,2]}));
    assert_eq!(exported[0]["issued"]["date-parts"], json!([[2026, 10, 13]]));
    assert_eq!(exported[0]["author"][0]["suffix"], "Jr.");
    assert_eq!(exported[0]["id"], "source-id");
    let mut edited = report.references[0].clone();
    edited.year = Some(2025);
    edited.doi = String::new();
    edited.creators.clear();
    let output: Value =
        serde_json::from_str(&export(&[edited], Format::CslJson).unwrap().text).unwrap();
    assert_eq!(output[0]["issued"]["date-parts"], json!([[2025, 10, 13]]));
    assert!(output[0].get("author").is_none());
    assert!(output[0].get("DOI").is_none());
}
#[test]
fn ris_roundtrip_handles_multiline_unicode_and_unknown_tags() {
    let input = "TY  - JOUR\r\nTI  - Über research\r\nAU  - García, Ana\r\nPY  - 2026/10/13\r\nAB  - First line\r\n      Second line\r\nKW  - methods\r\nZZ  - preserve me\r\nER  - \r\n";
    let report = import(input, Format::Ris).unwrap();
    let item = &report.references[0];
    assert_eq!(item.abstract_text, "First line\nSecond line");
    assert_eq!(item.creators[0].family, "García");
    let output = export(&report.references, Format::Ris).unwrap();
    assert!(output.text.contains("ZZ  - preserve me"));
    let second = import(&output.text, Format::Ris).unwrap();
    assert_eq!(second.references[0].abstract_text, item.abstract_text);
    assert_eq!(second.references[0].tags, vec!["methods"]);
}
#[test]
fn malformed_inputs_do_not_silently_drop_records() {
    for text in [
        "not json",
        "{}",
        "[]",
        "[{\"title\":\"missing type\"}]",
        "[{\"type\":\"book\",\"title\":123}]",
    ] {
        assert!(import(text, Format::CslJson).is_err(), "{text}");
    }
    for text in [
        "TI  - title\nER  - ",
        "TY  - BOOK\nTI  - unfinished",
        "TY  - BOOK\nTI  - first\nTY  - BOOK\nTI  - second\nER  - ",
        "TY  - BOOK\nTI  - title\nPY  - broken\nER  - ",
    ] {
        assert!(import(text, Format::Ris).is_err(), "{text}");
    }
    assert!(check_size(&"a".repeat(MAX_IMPORT_BYTES + 1)).is_err());
}
#[test]
fn plain_text_output_is_explicitly_not_a_citation_style() {
    let item = Reference::new("A source");
    let result = export(&[item], Format::Text).unwrap();
    assert!(result.text.contains("A source"));
    assert!(result.warnings[0].contains("no CSL"));
}

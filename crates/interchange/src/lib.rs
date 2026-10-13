use research_domain::*;
use serde::{Deserialize, Serialize};
use serde_json::{json, Map, Value};
use std::collections::BTreeMap;

pub const MAX_IMPORT_BYTES: usize = 10 * 1024 * 1024;
#[derive(Debug, Clone, Copy, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Format {
    CslJson,
    Ris,
    Snapshot,
    Text,
}
#[derive(Debug, Serialize, Deserialize)]
pub struct ImportReport {
    pub references: Vec<Reference>,
    pub warnings: Vec<String>,
}
#[derive(Debug, Serialize, Deserialize)]
pub struct ExportReport {
    pub text: String,
    pub warnings: Vec<String>,
}

pub fn check_size(text: &str) -> Result<()> {
    if text.len() > MAX_IMPORT_BYTES {
        return Err(Error::Import("Import limit is 10 MiB".into()));
    }
    Ok(())
}
pub fn import(text: &str, format: Format) -> Result<ImportReport> {
    check_size(text)?;
    let report = match format {
        Format::CslJson => import_csl(text),
        Format::Ris => import_ris(text),
        _ => Err(Error::Import(
            "Use CSL-JSON or RIS for reference import".into(),
        )),
    }?;
    if report.references.is_empty() {
        return Err(Error::Import("No references found".into()));
    }
    if report.references.len() > 10_000 {
        return Err(Error::Import("Import limit is 10,000 records".into()));
    }
    for item in &report.references {
        item.validate()?;
    }
    Ok(report)
}

fn string_field(map: &Map<String, Value>, key: &str) -> Result<String> {
    match map.get(key) {
        None => Ok(String::new()),
        Some(Value::String(value)) => Ok(value.clone()),
        _ => Err(Error::Import(format!("CSL field '{key}' must be text"))),
    }
}
fn import_csl(text: &str) -> Result<ImportReport> {
    let objects: Vec<Map<String, Value>> = serde_json::from_str(text)
        .map_err(|e| Error::Import(format!("Expected a CSL-JSON array: {e}")))?;
    let mut references = vec![];
    for fields in objects {
        let mut item = Reference::new(string_field(&fields, "title")?);
        item.item_type = string_field(&fields, "type")?;
        if item.item_type.is_empty() {
            return Err(Error::Import("Each CSL record needs a type".into()));
        }
        item.doi = string_field(&fields, "DOI")?;
        item.url = string_field(&fields, "URL")?;
        item.abstract_text = string_field(&fields, "abstract")?;
        if let Some(date) = fields.get("issued").and_then(|v| v.get("date-parts")) {
            let year = date
                .get(0)
                .and_then(|v| v.get(0))
                .and_then(Value::as_i64)
                .ok_or_else(|| Error::Import("Invalid CSL issued date-parts".into()))?;
            item.year =
                Some(i32::try_from(year).map_err(|_| Error::Import("Invalid year".into()))?);
        }
        for role in [
            "author",
            "editor",
            "translator",
            "composer",
            "director",
            "illustrator",
            "interviewer",
            "recipient",
            "reviewed-author",
            "collection-editor",
            "container-author",
            "original-author",
        ] {
            if let Some(value) = fields.get(role) {
                let creators = value
                    .as_array()
                    .ok_or_else(|| Error::Import(format!("CSL {role} must be an array")))?;
                for creator in creators {
                    let creator = creator
                        .as_object()
                        .ok_or_else(|| Error::Import("Invalid CSL creator".into()))?;
                    item.creators.push(Creator {
                        family: string_field(creator, "family")?,
                        given: string_field(creator, "given")?,
                        literal: string_field(creator, "literal")?,
                        role: role.into(),
                        fields: creator.clone(),
                    });
                }
            }
        }
        if let Some(keywords) = fields.get("keyword").and_then(Value::as_str) {
            item.tags = keywords
                .split(',')
                .map(str::trim)
                .filter(|v| !v.is_empty())
                .map(str::to_string)
                .collect();
        }
        item.fields = fields;
        references.push(item);
    }
    Ok(ImportReport { references, warnings: vec!["CSL-JSON carries bibliographic metadata; use a library snapshot for collections, knowledge and tasks.".into()] })
}

fn csl(item: &Reference) -> Value {
    let mut fields = item.fields.clone();
    fields.entry("id").or_insert_with(|| json!(item.id));
    fields.insert("type".into(), json!(item.item_type));
    fields.insert("title".into(), json!(item.title));
    for (key, value) in [
        ("DOI", &item.doi),
        ("URL", &item.url),
        ("abstract", &item.abstract_text),
    ] {
        if value.is_empty() {
            fields.remove(key);
        } else {
            fields.insert(key.into(), json!(value));
        }
    }
    let roles = [
        "author",
        "editor",
        "translator",
        "composer",
        "director",
        "illustrator",
        "interviewer",
        "recipient",
        "reviewed-author",
        "collection-editor",
        "container-author",
        "original-author",
    ];
    let mut roles: std::collections::BTreeSet<&str> = roles.into_iter().collect();
    roles.extend(item.creators.iter().map(|creator| creator.role.as_str()));
    for role in roles {
        fields.remove(role);
        let creators: Vec<Value> = item
            .creators
            .iter()
            .filter(|v| v.role == role)
            .map(|c| {
                let mut data = c.fields.clone();
                for name in ["family", "given", "literal"] {
                    data.remove(name);
                }
                if !c.literal.is_empty() {
                    data.insert("literal".into(), json!(c.literal));
                } else {
                    data.insert("family".into(), json!(c.family));
                    data.insert("given".into(), json!(c.given));
                }
                Value::Object(data)
            })
            .collect();
        if !creators.is_empty() {
            fields.insert(role.into(), Value::Array(creators));
        }
    }
    if let Some(year) = item.year {
        let mut issued = fields
            .get("issued")
            .and_then(Value::as_object)
            .cloned()
            .unwrap_or_default();
        let mut parts = issued
            .get("date-parts")
            .and_then(Value::as_array)
            .cloned()
            .unwrap_or_default();
        if parts.is_empty() {
            parts.push(json!([year]));
        }
        if let Some(first) = parts[0].as_array_mut() {
            if first.is_empty() {
                first.push(json!(year));
            } else {
                first[0] = json!(year);
            }
        } else {
            parts[0] = json!([year]);
        }
        issued.insert("date-parts".into(), Value::Array(parts));
        fields.insert("issued".into(), Value::Object(issued));
    } else if fields
        .get("issued")
        .is_some_and(|v| v.get("date-parts").is_some())
    {
        fields.remove("issued");
    }
    if !item.tags.is_empty() {
        fields.insert("keyword".into(), json!(item.tags.join(", ")));
    } else {
        fields.remove("keyword");
    }
    Value::Object(fields)
}

fn import_ris(text: &str) -> Result<ImportReport> {
    let mut records: Vec<BTreeMap<String, Vec<String>>> = vec![];
    let mut active: Option<BTreeMap<String, Vec<String>>> = None;
    let mut last_tag = String::new();
    for (index, line) in text.trim_start_matches('\u{feff}').lines().enumerate() {
        let line = line.trim_end_matches('\r');
        if line.trim().is_empty() {
            continue;
        }
        let tagged =
            line.as_bytes().get(2..6) == Some(b"  - ") || line.ends_with("  -") && line.len() == 5;
        if tagged {
            let tag = &line[..2];
            let value = line.get(6..).unwrap_or("").to_string();
            match tag {
                "TY" => {
                    if active.is_some() {
                        return Err(Error::Import(format!(
                            "Missing ER before line {}",
                            index + 1
                        )));
                    }
                    active = Some(BTreeMap::from([("TY".into(), vec![value])]));
                }
                "ER" => records.push(
                    active
                        .take()
                        .ok_or_else(|| Error::Import("ER without TY".into()))?,
                ),
                _ => active
                    .as_mut()
                    .ok_or_else(|| Error::Import(format!("Expected TY at line {}", index + 1)))?
                    .entry(tag.into())
                    .or_default()
                    .push(value),
            }
            last_tag = tag.into();
        } else if line.starts_with(' ') {
            let values = active.as_mut().and_then(|record| record.get_mut(&last_tag));
            let last = values
                .and_then(|v| v.last_mut())
                .ok_or_else(|| Error::Import("Unexpected RIS continuation".into()))?;
            last.push('\n');
            last.push_str(line.trim_start());
        } else {
            return Err(Error::Import(format!("Malformed RIS line {}", index + 1)));
        }
    }
    if active.is_some() {
        return Err(Error::Import("Last RIS record is missing ER".into()));
    }
    let mut references = vec![];
    let mut warnings = vec!["Basic RIS support. Original tags are preserved in _ris; use snapshots for complete application data.".into()];
    for record in records {
        let first = |tags: &[&str]| {
            tags.iter()
                .find_map(|tag| record.get(*tag).and_then(|v| v.first()))
                .cloned()
                .unwrap_or_default()
        };
        let mut item = Reference::new(first(&["TI", "T1"]));
        item.item_type = match first(&["TY"]).as_str() {
            "JOUR" | "JFULL" => "article-journal",
            "BOOK" => "book",
            "CHAP" => "chapter",
            "THES" => "thesis",
            "RPRT" => "report",
            "CONF" | "CPAPER" => "paper-conference",
            "ELEC" => "webpage",
            _ => {
                warnings.push(format!(
                    "Unmapped RIS type for '{}'; retained in _ris",
                    item.title
                ));
                "document"
            }
        }
        .into();
        let year = first(&["PY", "Y1", "DA"]);
        if !year.is_empty() {
            item.year = Some(
                year.split('/')
                    .next()
                    .unwrap_or("")
                    .parse()
                    .map_err(|_| Error::Import(format!("Invalid RIS year: {year}")))?,
            );
        }
        item.doi = first(&["DO"]);
        item.url = first(&["UR"]);
        item.abstract_text = first(&["AB", "N2"]);
        for (tag, role) in [("AU", "author"), ("A1", "author"), ("A2", "editor")] {
            for value in record.get(tag).into_iter().flatten() {
                let (family, given, literal) = if let Some((family, given)) = value.split_once(',')
                {
                    (family.trim().into(), given.trim().into(), String::new())
                } else {
                    (String::new(), String::new(), value.clone())
                };
                item.creators.push(Creator {
                    family,
                    given,
                    literal,
                    role: role.into(),
                    fields: Map::new(),
                });
            }
        }
        item.tags = record.get("KW").cloned().unwrap_or_default();
        for (ris, csl) in [
            ("JO", "container-title"),
            ("JF", "container-title"),
            ("T2", "container-title"),
            ("VL", "volume"),
            ("IS", "issue"),
            ("PB", "publisher"),
            ("CY", "publisher-place"),
            ("SN", "ISBN"),
        ] {
            let value = first(&[ris]);
            if !value.is_empty() {
                item.fields.entry(csl).or_insert(json!(value));
            }
        }
        let start = first(&["SP"]);
        let end = first(&["EP"]);
        if !start.is_empty() {
            item.fields.insert(
                "page".into(),
                json!(if end.is_empty() {
                    start
                } else {
                    format!("{start}-{end}")
                }),
            );
        }
        item.fields.insert("_ris".into(), json!(record));
        references.push(item);
    }
    Ok(ImportReport {
        references,
        warnings,
    })
}

fn ris(items: &[Reference]) -> String {
    let mut text = String::new();
    for item in items {
        let mut record: BTreeMap<String, Vec<String>> = item
            .fields
            .get("_ris")
            .and_then(|v| serde_json::from_value(v.clone()).ok())
            .unwrap_or_default();
        let original_kind = record.get("TY").and_then(|values| values.first()).cloned();
        // Remove aliases before emitting authoritative values, avoiding stale metadata.
        for tag in [
            "TY", "TI", "T1", "PY", "Y1", "DA", "DO", "UR", "AB", "N2", "AU", "A1", "A2", "KW",
            "JO", "JF", "T2", "VL", "IS", "PB", "CY", "SN", "SP", "EP", "ER",
        ] {
            record.remove(tag);
        }
        let kind = match item.item_type.as_str() {
            "article-journal" => "JOUR",
            "book" => "BOOK",
            "chapter" => "CHAP",
            "thesis" => "THES",
            "report" => "RPRT",
            "paper-conference" => "CPAPER",
            "webpage" => "ELEC",
            _ if item.item_type == "document" => original_kind.as_deref().unwrap_or("GEN"),
            _ => "GEN",
        };
        let mut emit = |tag: &str, value: &str| {
            if !value.is_empty() {
                let value = value.replace('\r', "").replace('\n', "\n      ");
                text.push_str(&format!("{tag}  - {value}\n"));
            }
        };
        emit("TY", kind);
        emit("TI", &item.title);
        if let Some(year) = item.year {
            emit("PY", &year.to_string());
        }
        emit("DO", &item.doi);
        emit("UR", &item.url);
        emit("AB", &item.abstract_text);
        for creator in &item.creators {
            let value = if !creator.literal.is_empty() {
                creator.literal.clone()
            } else {
                format!("{}, {}", creator.family, creator.given)
            };
            emit(if creator.role == "editor" { "A2" } else { "AU" }, &value);
        }
        for tag in &item.tags {
            emit("KW", tag);
        }
        for (tag, field) in [
            ("JO", "container-title"),
            ("VL", "volume"),
            ("IS", "issue"),
            ("PB", "publisher"),
            ("CY", "publisher-place"),
            ("SN", "ISBN"),
            ("SP", "page"),
        ] {
            if let Some(value) = item.fields.get(field).and_then(Value::as_str) {
                emit(tag, value);
            }
        }
        for (tag, values) in record {
            for value in values {
                emit(&tag, &value);
            }
        }
        text.push_str("ER  - \n\n");
    }
    text
}

pub fn export(items: &[Reference], format: Format) -> Result<ExportReport> {
    let (text, warnings) = match format {
        Format::CslJson => (serde_json::to_string_pretty(&items.iter().map(csl).collect::<Vec<_>>()).map_err(|e| Error::Import(e.to_string()))?, vec!["Bibliographic metadata only. Library organization requires a snapshot.".into()]),
        Format::Ris => (ris(items), vec!["RIS is a basic subset: unsupported CSL fields and creator roles may not map. Use CSL-JSON or a snapshot to retain metadata.".into()]),
        Format::Text => (items.iter().map(|item| {
            let names = item.creators.iter().filter(|c| c.role == "author").map(|c| if c.literal.is_empty() { format!("{} {}", c.given, c.family).trim().into() } else { c.literal.clone() }).collect::<Vec<String>>().join(", ");
            format!("{}{}{}{}", if names.is_empty() { String::new() } else { format!("{names}. ") }, item.year.map(|y| format!("({y}). ")).unwrap_or_default(), item.title, if item.doi.is_empty() { ".".into() } else { format!(". https://doi.org/{}", item.doi) })
        }).collect::<Vec<_>>().join("\n\n"), vec!["Basic text bibliography; no CSL style processing is implemented.".into()]),
        Format::Snapshot => return Err(Error::Validation("Use the snapshot application command".into())),
    };
    Ok(ExportReport { text, warnings })
}

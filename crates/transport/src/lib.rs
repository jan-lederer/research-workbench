//! Shared command protocol for the browser adapter and native mobile FFI.
use research_application::{Library, ReferenceQuery};
use research_domain::{Error, Result};
use serde_json::Value;

pub fn dispatch(library: &mut Library, command: &str, args: Value) -> Result<Value> {
    fn parse<T: serde::de::DeserializeOwned>(value: Value) -> Result<T> {
        serde_json::from_value(value).map_err(|e| Error::Validation(e.to_string()))
    }
    fn output(value: impl serde::Serialize) -> Result<Value> {
        serde_json::to_value(value).map_err(|e| Error::Storage(e.to_string()))
    }
    match command {
        "library_snapshot" => output(library.snapshot()?),
        "list_references" => {
            output(library.references(parse::<ReferenceQuery>(args["query"].clone())?)?)
        }
        "save_reference" => output(library.save_reference(parse(args["item"].clone())?)?),
        "save_collection" => output(library.save_collection(parse(args["item"].clone())?)?),
        "save_knowledge" => output(library.save_knowledge(parse(args["item"].clone())?)?),
        "save_task" => output(library.save_task(parse(args["item"].clone())?)?),
        "find_duplicates" => output(library.duplicates()?),
        "import_references" => output(library.import_references(
            &parse::<String>(args["text"].clone())?,
            parse(args["format"].clone())?,
        )?),
        "export_references" => output(library.export_references(
            &parse::<Vec<String>>(args["ids"].clone())?,
            parse(args["format"].clone())?,
        )?),
        "restore_snapshot" => {
            library.restore_snapshot(&parse::<String>(args["text"].clone())?)?;
            Ok(Value::Null)
        }
        _ => Err(Error::Validation("Unknown command".into())),
    }
}

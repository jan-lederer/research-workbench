//! Small, versioned C ABI. Android ships this library; business rules remain in
//! the same domain/application/storage crates used by the Tauri desktop shell.
use research_application::Library;
use research_interchange::MAX_IMPORT_BYTES;
use serde_json::{json, Value};
use std::ffi::{c_char, CString};
use std::path::Path;

#[no_mangle]
pub extern "C" fn research_abi_version() -> u32 {
    1
}

fn execute(database: &str, request: &str) -> std::result::Result<Value, String> {
    if database.is_empty() || database.contains('\0') {
        return Err("Invalid library path".into());
    }
    research_interchange::check_size(request).map_err(|error| error.to_string())?;
    let body: Value = serde_json::from_str(request).map_err(|error| error.to_string())?;
    let command = body["command"].as_str().ok_or("Command must be a string")?;
    if let Some(parent) = Path::new(database)
        .parent()
        .filter(|p| !p.as_os_str().is_empty())
    {
        std::fs::create_dir_all(parent).map_err(|error| error.to_string())?;
    }
    let mut library = Library::open(database).map_err(|error| error.to_string())?;
    research_transport::dispatch(&mut library, command, body["args"].clone())
        .map_err(|error| error.to_string())
}

fn response(result: std::result::Result<Value, String>) -> *mut c_char {
    let envelope = match result {
        Ok(data) => json!({ "data": data }),
        Err(error) => json!({ "error": error }),
    };
    // JSON escapes control characters, so the encoded result contains no NUL.
    CString::new(envelope.to_string())
        .expect("JSON contains no raw NUL")
        .into_raw()
}

/// Invoke one application command; inputs are borrowed, output is Rust-owned.
/// Each call opens an independent SQLite connection with the shared busy timeout.
///
/// # Safety
/// Both pointers must address readable buffers of their respective lengths for
/// the duration of this call. The returned pointer must be freed exactly once
/// using `research_free`, never using Dart's allocator or libc's free.
#[no_mangle]
pub unsafe extern "C" fn research_call(
    database: *const u8,
    database_length: usize,
    request: *const u8,
    request_length: usize,
) -> *mut c_char {
    if database.is_null()
        || request.is_null()
        || database_length > 4096
        || request_length > MAX_IMPORT_BYTES
    {
        return response(Err(
            "Invalid input buffers or input size limit exceeded".into()
        ));
    }
    let result = std::panic::catch_unwind(|| {
        let database = std::str::from_utf8(std::slice::from_raw_parts(database, database_length))
            .map_err(|_| "Library path is not UTF-8".to_string())?;
        let request = std::str::from_utf8(std::slice::from_raw_parts(request, request_length))
            .map_err(|_| "Command is not UTF-8".to_string())?;
        execute(database, request)
    })
    .unwrap_or_else(|_| Err("The native application core failed".into()));
    response(result)
}

/// Release a result returned by `research_call`.
///
/// # Safety
/// Pointer must be null or an unfreed pointer returned by `research_call`.
#[no_mangle]
pub unsafe extern "C" fn research_free(pointer: *mut c_char) {
    if !pointer.is_null() {
        drop(CString::from_raw(pointer));
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use research_domain::Reference;
    use std::ffi::CStr;

    fn invoke(path: &str, body: Value) -> Value {
        let request = body.to_string();
        let pointer =
            unsafe { research_call(path.as_ptr(), path.len(), request.as_ptr(), request.len()) };
        let result =
            unsafe { serde_json::from_str(CStr::from_ptr(pointer).to_str().unwrap()).unwrap() };
        unsafe {
            research_free(pointer);
        }
        result
    }

    #[test]
    fn ffi_persists_records_and_preserves_revision_conflicts_across_calls() {
        let path = std::env::temp_dir().join(format!(
            "research-ffi-{}.sqlite3",
            research_domain::new_id()
        ));
        let database = path.to_str().unwrap();
        let reference = Reference::new("Native Android research");
        let saved = invoke(
            database,
            json!({"command":"save_reference", "args":{"item":reference}}),
        );
        assert_eq!(saved["data"]["revision"], 1);
        let snapshot = invoke(database, json!({"command":"library_snapshot", "args":{}}));
        assert_eq!(snapshot["data"]["references"][0]["title"], reference.title);
        let stale = invoke(
            database,
            json!({"command":"save_reference", "args":{"item":reference}}),
        );
        assert!(stale["error"].as_str().unwrap().contains("changed"));
        std::fs::remove_file(path).unwrap();
    }

    #[test]
    fn ffi_rejects_invalid_buffers_utf8_commands_and_unknown_commands() {
        assert_eq!(research_abi_version(), 1);
        let null = unsafe { research_call(std::ptr::null(), 0, std::ptr::null(), 0) };
        assert!(unsafe { CStr::from_ptr(null) }
            .to_str()
            .unwrap()
            .contains("error"));
        unsafe {
            research_free(null);
            research_free(std::ptr::null_mut());
        }
        let database = b":memory:";
        let bad = [0xff];
        let result =
            unsafe { research_call(database.as_ptr(), database.len(), bad.as_ptr(), bad.len()) };
        assert!(unsafe { CStr::from_ptr(result) }
            .to_str()
            .unwrap()
            .contains("UTF-8"));
        unsafe {
            research_free(result);
        }
        assert!(
            invoke(":memory:", json!({"command":"no_such_command", "args":{}}))["error"]
                .as_str()
                .unwrap()
                .contains("Unknown command")
        );
    }
}

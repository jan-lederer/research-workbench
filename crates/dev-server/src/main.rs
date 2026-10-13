//! Local development adapter. Production desktop uses Tauri, not this server.
use research_application::Library;
use research_domain::{Error, Result};
use research_interchange::MAX_IMPORT_BYTES;
use research_transport::dispatch;
use serde_json::{json, Value};
use std::io::Read;
use tiny_http::{Header, Method, Response, Server, StatusCode};

fn main() -> std::result::Result<(), Box<dyn std::error::Error + Send + Sync>> {
    let database = std::env::args()
        .nth(1)
        .unwrap_or_else(|| "target/dev-library.sqlite3".into());
    if let Some(parent) = std::path::Path::new(&database)
        .parent()
        .filter(|p| !p.as_os_str().is_empty())
    {
        std::fs::create_dir_all(parent)?;
    }
    let mut library = Library::open(&database)?;
    let server = Server::http("127.0.0.1:4318")?;
    eprintln!("Rust development API at 127.0.0.1:4318; database: {database}");
    for mut request in server.incoming_requests() {
        let origin_valid = request
            .headers()
            .iter()
            .filter(|h| h.field.equiv("Origin"))
            .all(|h| {
                matches!(
                    h.value.as_str(),
                    "http://127.0.0.1:1420" | "http://localhost:1420"
                )
            });
        let host_valid = request
            .headers()
            .iter()
            .filter(|h| h.field.equiv("Host"))
            .all(|h| matches!(h.value.as_str(), "127.0.0.1:4318" | "localhost:4318"));
        let json_content = request.headers().iter().any(|h| {
            h.field.equiv("Content-Type") && h.value.as_str().starts_with("application/json")
        });
        if request.method() != &Method::Post
            || request.url() != "/api/command"
            || !origin_valid
            || !host_valid
            || !json_content
        {
            let _ = request.respond(Response::empty(StatusCode(403)));
            continue;
        }
        let result = (|| -> Result<Value> {
            let mut text = String::new();
            request
                .as_reader()
                .take((MAX_IMPORT_BYTES + 1) as u64)
                .read_to_string(&mut text)
                .map_err(|e| Error::Validation(e.to_string()))?;
            research_interchange::check_size(&text)?;
            let body: Value =
                serde_json::from_str(&text).map_err(|e| Error::Validation(e.to_string()))?;
            dispatch(
                &mut library,
                body["command"].as_str().unwrap_or(""),
                body["args"].clone(),
            )
        })();
        let (status, body) = match result {
            Ok(value) => (200, json!({ "data": value })),
            Err(error) => (400, json!({ "error": error.to_string() })),
        };
        let header = Header::from_bytes("Content-Type", "application/json").expect("static header");
        let _ = request.respond(
            Response::from_string(body.to_string())
                .with_status_code(status)
                .with_header(header),
        );
    }
    Ok(())
}

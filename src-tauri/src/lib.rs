use research_application::{Library, ReferenceQuery};
use research_domain::*;
use research_interchange::{ExportReport, Format, ImportReport};
use std::sync::Mutex;
use tauri::{Manager, State};

struct AppState(Mutex<Library>);
type CommandResult<T> = std::result::Result<T, String>;
fn with_library<T>(
    state: State<'_, AppState>,
    action: impl FnOnce(&mut Library) -> Result<T>,
) -> CommandResult<T> {
    let mut library =
        state.inner().0.lock().map_err(|_| {
            "The database service is unavailable. Restart the application.".to_string()
        })?;
    action(&mut library).map_err(|e| e.to_string())
}

#[tauri::command]
fn library_snapshot(state: State<'_, AppState>) -> CommandResult<Snapshot> {
    with_library(state, |l| l.snapshot())
}
#[tauri::command]
fn list_references(
    state: State<'_, AppState>,
    query: ReferenceQuery,
) -> CommandResult<Vec<Reference>> {
    with_library(state, |l| l.references(query))
}
#[tauri::command]
fn save_reference(state: State<'_, AppState>, item: Reference) -> CommandResult<Reference> {
    with_library(state, |l| l.save_reference(item))
}
#[tauri::command]
fn save_collection(state: State<'_, AppState>, item: Collection) -> CommandResult<Collection> {
    with_library(state, |l| l.save_collection(item))
}
#[tauri::command]
fn save_knowledge(state: State<'_, AppState>, item: KnowledgeItem) -> CommandResult<KnowledgeItem> {
    with_library(state, |l| l.save_knowledge(item))
}
#[tauri::command]
fn save_task(state: State<'_, AppState>, item: Task) -> CommandResult<Task> {
    with_library(state, |l| l.save_task(item))
}
#[tauri::command]
fn import_references(
    state: State<'_, AppState>,
    text: String,
    format: Format,
) -> CommandResult<ImportReport> {
    with_library(state, |l| l.import_references(&text, format))
}
#[tauri::command]
fn export_references(
    state: State<'_, AppState>,
    ids: Vec<String>,
    format: Format,
) -> CommandResult<ExportReport> {
    with_library(state, |l| l.export_references(&ids, format))
}
#[tauri::command]
fn restore_snapshot(state: State<'_, AppState>, text: String) -> CommandResult<()> {
    with_library(state, |l| l.restore_snapshot(&text))
}
#[tauri::command]
fn find_duplicates(state: State<'_, AppState>) -> CommandResult<Vec<Vec<String>>> {
    with_library(state, |l| l.duplicates())
}

pub fn run() {
    tauri::Builder::default()
        .setup(|app| {
            let directory = app.path().app_data_dir()?;
            std::fs::create_dir_all(&directory)?;
            let library = Library::open(directory.join("library.sqlite3"))?;
            app.manage(AppState(Mutex::new(library)));
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            library_snapshot,
            list_references,
            save_reference,
            save_collection,
            save_knowledge,
            save_task,
            import_references,
            export_references,
            restore_snapshot,
            find_duplicates
        ])
        .run(tauri::generate_context!())
        .expect("Unable to launch Research Workbench");
}

use chrono::NaiveDate;
use serde::{Deserialize, Serialize};
use serde_json::{Map, Value};
use thiserror::Error;
use uuid::Uuid;

pub type Result<T> = std::result::Result<T, Error>;

pub const CREATOR_ROLES: &[&str] = &[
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

#[derive(Debug, Error)]
pub enum Error {
    #[error("{0}")]
    Validation(String),
    #[error("Record not found: {0}")]
    NotFound(String),
    #[error("This record changed in another editor. Reload it before saving.")]
    Conflict,
    #[error("Storage error: {0}")]
    Storage(String),
    #[error("Import error: {0}")]
    Import(String),
}

pub fn new_id() -> String {
    Uuid::new_v4().to_string()
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "camelCase")]
pub struct Creator {
    #[serde(default)]
    pub given: String,
    #[serde(default)]
    pub family: String,
    #[serde(default)]
    pub literal: String,
    #[serde(default = "author_role")]
    pub role: String,
    /// Additional name attributes stay with the creator across edits/removal.
    #[serde(default)]
    pub fields: Map<String, Value>,
}
fn author_role() -> String {
    "author".into()
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Reference {
    pub id: String,
    pub revision: u64,
    pub item_type: String,
    pub title: String,
    #[serde(default)]
    pub creators: Vec<Creator>,
    #[serde(default)]
    pub year: Option<i32>,
    #[serde(default)]
    pub doi: String,
    #[serde(default)]
    pub url: String,
    #[serde(default)]
    pub abstract_text: String,
    #[serde(default)]
    pub tags: Vec<String>,
    #[serde(default)]
    pub collection_ids: Vec<String>,
    #[serde(default)]
    pub fields: Map<String, Value>,
    #[serde(default)]
    pub trashed: bool,
}

impl Reference {
    pub fn new(title: impl Into<String>) -> Self {
        Self {
            id: new_id(),
            revision: 0,
            item_type: "article-journal".into(),
            title: title.into(),
            creators: vec![],
            year: None,
            doi: String::new(),
            url: String::new(),
            abstract_text: String::new(),
            tags: vec![],
            collection_ids: vec![],
            fields: Map::new(),
            trashed: false,
        }
    }
    pub fn validate(&self) -> Result<()> {
        validate_id(&self.id)?;
        required(&self.title, "Title")?;
        required(&self.item_type, "Reference type")?;
        if self.year.is_some_and(|v| !(-9999..=9999).contains(&v)) {
            return Err(Error::Validation(
                "Year must be between -9999 and 9999".into(),
            ));
        }
        for creator in &self.creators {
            if creator.family.trim().is_empty() && creator.literal.trim().is_empty() {
                return Err(Error::Validation(
                    "A creator needs a family name or organization name".into(),
                ));
            }
            required(&creator.role, "Creator role")?;
            if !CREATOR_ROLES.contains(&creator.role.as_str()) {
                return Err(Error::Validation("Unsupported creator role".into()));
            }
        }
        for tag in &self.tags {
            required(tag, "Tag")?;
        }
        for id in &self.collection_ids {
            validate_id(id)?;
        }
        Ok(())
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Collection {
    pub id: String,
    pub revision: u64,
    pub name: String,
    pub parent_id: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum KnowledgeKind {
    Note,
    Quotation,
    Paraphrase,
    Summary,
    Comment,
    Idea,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct KnowledgeItem {
    pub id: String,
    pub revision: u64,
    pub reference_id: Option<String>,
    pub kind: KnowledgeKind,
    pub title: String,
    pub text: String,
    pub locator: String,
    pub collection_ids: Vec<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "snake_case")]
pub enum TaskStatus {
    Todo,
    Doing,
    Done,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Task {
    pub id: String,
    pub revision: u64,
    pub reference_id: Option<String>,
    pub title: String,
    pub task_type: String,
    pub due_date: Option<String>,
    pub priority: u8,
    pub status: TaskStatus,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Snapshot {
    pub version: u32,
    pub references: Vec<Reference>,
    pub collections: Vec<Collection>,
    pub knowledge: Vec<KnowledgeItem>,
    pub tasks: Vec<Task>,
}

pub fn required(value: &str, name: &str) -> Result<()> {
    if value.trim().is_empty() {
        return Err(Error::Validation(format!("{name} is required")));
    }
    if value.len() > 1_000_000 {
        return Err(Error::Validation(format!("{name} is too long")));
    }
    Ok(())
}
pub fn validate_id(id: &str) -> Result<()> {
    Uuid::parse_str(id).map_err(|_| Error::Validation("Invalid record identifier".into()))?;
    Ok(())
}
pub fn validate_task(task: &Task) -> Result<()> {
    validate_id(&task.id)?;
    required(&task.title, "Task title")?;
    required(&task.task_type, "Task type")?;
    if task.priority > 3 {
        return Err(Error::Validation("Priority must be between 0 and 3".into()));
    }
    if let Some(date) = &task.due_date {
        let parsed = NaiveDate::parse_from_str(date, "%Y-%m-%d")
            .map_err(|_| Error::Validation("Due date must be a valid YYYY-MM-DD date".into()))?;
        if parsed.format("%Y-%m-%d").to_string() != *date {
            return Err(Error::Validation("Due date must use YYYY-MM-DD".into()));
        }
    }
    Ok(())
}

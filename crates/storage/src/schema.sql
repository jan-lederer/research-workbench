BEGIN IMMEDIATE;
CREATE TABLE refs (
  id TEXT PRIMARY KEY, revision INTEGER NOT NULL, trashed INTEGER NOT NULL,
  data TEXT NOT NULL CHECK(json_valid(data))
);
CREATE TABLE collections (
  id TEXT PRIMARY KEY, revision INTEGER NOT NULL,
  parent_id TEXT REFERENCES collections(id), data TEXT NOT NULL CHECK(json_valid(data))
);
CREATE TABLE knowledge (
  id TEXT PRIMARY KEY, revision INTEGER NOT NULL,
  reference_id TEXT REFERENCES refs(id), data TEXT NOT NULL CHECK(json_valid(data))
);
CREATE TABLE tasks (
  id TEXT PRIMARY KEY, revision INTEGER NOT NULL,
  reference_id TEXT REFERENCES refs(id), data TEXT NOT NULL CHECK(json_valid(data))
);
CREATE TABLE ref_collections (
  reference_id TEXT NOT NULL REFERENCES refs(id) ON DELETE CASCADE,
  collection_id TEXT NOT NULL REFERENCES collections(id),
  PRIMARY KEY(reference_id,collection_id)
);
CREATE TABLE knowledge_collections (
  knowledge_id TEXT NOT NULL REFERENCES knowledge(id) ON DELETE CASCADE,
  collection_id TEXT NOT NULL REFERENCES collections(id),
  PRIMARY KEY(knowledge_id,collection_id)
);
CREATE INDEX refs_trashed ON refs(trashed);
CREATE INDEX collections_parent ON collections(parent_id);
CREATE INDEX knowledge_reference ON knowledge(reference_id);
CREATE INDEX tasks_reference ON tasks(reference_id);
PRAGMA user_version = 1;
COMMIT;

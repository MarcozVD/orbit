ALTER TABLE profiles ADD COLUMN visible INTEGER NOT NULL DEFAULT 1;

CREATE TABLE bridge_agents (
    id TEXT PRIMARY KEY NOT NULL,
    document TEXT NOT NULL,
    present INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE bridge_items (
    item_id TEXT PRIMARY KEY NOT NULL REFERENCES items(id) ON DELETE CASCADE,
    fingerprint TEXT NOT NULL
);

CREATE TABLE runs (
    id TEXT PRIMARY KEY NOT NULL,
    project_id TEXT NOT NULL REFERENCES projects(id),
    status TEXT NOT NULL,
    document TEXT NOT NULL
);
CREATE INDEX runs_by_project ON runs (project_id, status);

CREATE TABLE bridge_log_entries (
    id TEXT PRIMARY KEY NOT NULL
);

CREATE TABLE questions (
    id TEXT PRIMARY KEY NOT NULL,
    state TEXT NOT NULL,
    expires_at TEXT NOT NULL,
    document TEXT NOT NULL,
    bridge_key TEXT UNIQUE
);
CREATE INDEX questions_by_state ON questions (state, expires_at);

CREATE TABLE question_answers (
    question_id TEXT PRIMARY KEY NOT NULL REFERENCES questions(id),
    answer TEXT NOT NULL,
    actor TEXT NOT NULL,
    answered_at TEXT NOT NULL,
    destination TEXT NOT NULL
);

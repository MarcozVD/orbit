CREATE TABLE profiles (
    id TEXT PRIMARY KEY NOT NULL,
    catalog_order INTEGER NOT NULL,
    document TEXT NOT NULL
);

CREATE TABLE spaces (
    id TEXT PRIMARY KEY NOT NULL,
    document TEXT NOT NULL,
    profile_id TEXT GENERATED ALWAYS AS (json_extract(document, '$.profile_id')) STORED NOT NULL
        REFERENCES profiles (id),
    display_order INTEGER GENERATED ALWAYS AS (json_extract(document, '$.order')) STORED NOT NULL
);

CREATE TABLE projects (
    id TEXT PRIMARY KEY NOT NULL,
    document TEXT NOT NULL,
    space_id TEXT GENERATED ALWAYS AS (json_extract(document, '$.space_id')) STORED NOT NULL
        REFERENCES spaces (id),
    status TEXT GENERATED ALWAYS AS (json_extract(document, '$.status')) STORED NOT NULL
);

CREATE TABLE items (
    id TEXT PRIMARY KEY NOT NULL,
    document TEXT NOT NULL,
    position REAL,
    space_id TEXT GENERATED ALWAYS AS (json_extract(document, '$.space_id')) STORED NOT NULL
        REFERENCES spaces (id),
    project_id TEXT GENERATED ALWAYS AS (json_extract(document, '$.project_id')) STORED
        REFERENCES projects (id),
    status TEXT GENERATED ALWAYS AS (json_extract(document, '$.status')) STORED NOT NULL,
    kind TEXT GENERATED ALWAYS AS (json_extract(document, '$.kind')) STORED NOT NULL,
    due_date TEXT GENERATED ALWAYS AS (json_extract(document, '$.due_date')) STORED
);
CREATE INDEX items_by_space ON items (space_id, status, kind);
CREATE INDEX items_by_project ON items (project_id);
CREATE INDEX items_by_due_date ON items (due_date);

CREATE TABLE calculations (
    id TEXT PRIMARY KEY NOT NULL,
    item_id TEXT NOT NULL REFERENCES items (id) ON DELETE CASCADE,
    document TEXT NOT NULL
);
CREATE INDEX calculations_by_item ON calculations (item_id);

CREATE TABLE events (
    sequence INTEGER PRIMARY KEY,
    id TEXT NOT NULL UNIQUE,
    at TEXT NOT NULL,
    document TEXT NOT NULL
);
CREATE INDEX events_by_time ON events (at);

CREATE TRIGGER events_no_update BEFORE UPDATE ON events
BEGIN
    SELECT RAISE(ABORT, 'the event log is append-only');
END;

CREATE TRIGGER events_no_delete BEFORE DELETE ON events
BEGIN
    SELECT RAISE(ABORT, 'the event log is append-only');
END;

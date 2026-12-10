CREATE TABLE notices (
    id TEXT PRIMARY KEY NOT NULL,
    dedupe_key TEXT NOT NULL UNIQUE,
    local_day TEXT NOT NULL,
    kind TEXT NOT NULL,
    document TEXT NOT NULL,
    manual INTEGER NOT NULL DEFAULT 0,
    responded_by TEXT,
    responded_at TEXT,
    answered INTEGER GENERATED ALWAYS AS (json_extract(document, '$.answer') IS NOT NULL) STORED NOT NULL
);
CREATE INDEX notices_by_day ON notices (local_day, kind);

CREATE TABLE notice_blocks (
    item_id TEXT PRIMARY KEY NOT NULL REFERENCES items(id) ON DELETE CASCADE,
    source_item_id TEXT NOT NULL REFERENCES items(id) ON DELETE CASCADE
);
CREATE INDEX notice_blocks_by_source ON notice_blocks (source_item_id);

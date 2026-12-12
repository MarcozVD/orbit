CREATE TABLE accounts (
  id TEXT PRIMARY KEY,
  login_id TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  recovery_hash TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE sessions (
  token_hash TEXT PRIMARY KEY,
  account_id TEXT NOT NULL REFERENCES accounts(id),
  expires_at TEXT NOT NULL
);
CREATE INDEX sessions_account ON sessions(account_id);
CREATE INDEX sessions_expiration ON sessions(expires_at);

CREATE TABLE account_plans (
  account_id TEXT PRIMARY KEY REFERENCES accounts(id),
  plan TEXT NOT NULL CHECK (plan IN ('free', 'pro', 'team')),
  next_plan TEXT CHECK (next_plan IN ('free', 'pro', 'team')),
  change_at TEXT,
  change_reason TEXT CHECK (change_reason IN ('downgrade', 'payment_grace')),
  stripe_subscription TEXT UNIQUE,
  stripe_customer TEXT,
  CHECK (
    (next_plan IS NULL AND change_at IS NULL AND change_reason IS NULL)
    OR (next_plan IS NOT NULL AND change_at IS NOT NULL AND change_reason IS NOT NULL)
  ),
  CHECK ((stripe_subscription IS NULL) = (stripe_customer IS NULL))
);

CREATE TABLE manual_plan_audit (
  id TEXT PRIMARY KEY,
  account_id TEXT NOT NULL REFERENCES accounts(id),
  requested_plan TEXT NOT NULL CHECK (requested_plan IN ('free', 'pro', 'team')),
  at TEXT NOT NULL
);

CREATE TABLE teams (
  id TEXT PRIMARY KEY,
  owner_id TEXT NOT NULL UNIQUE REFERENCES accounts(id),
  name TEXT NOT NULL,
  created_at TEXT NOT NULL
);

-- The owner is represented by teams.owner_id and always occupies one seat.
CREATE TABLE memberships (
  team_id TEXT NOT NULL REFERENCES teams(id),
  account_id TEXT NOT NULL REFERENCES accounts(id),
  role TEXT NOT NULL CHECK (role IN ('admin', 'member', 'viewer')),
  PRIMARY KEY (team_id, account_id)
);
CREATE INDEX memberships_account ON memberships(account_id);

CREATE TABLE invitations (
  team_id TEXT NOT NULL REFERENCES teams(id),
  account_id TEXT NOT NULL REFERENCES accounts(id),
  token_hash TEXT NOT NULL UNIQUE,
  role TEXT NOT NULL CHECK (role IN ('admin', 'member', 'viewer')),
  expires_at TEXT NOT NULL,
  PRIMARY KEY (team_id, account_id)
);
CREATE INDEX invitations_expiration ON invitations(expires_at);

CREATE TABLE team_audit (
  id TEXT PRIMARY KEY,
  team_id TEXT NOT NULL REFERENCES teams(id),
  actor_id TEXT NOT NULL REFERENCES accounts(id),
  subject_id TEXT REFERENCES accounts(id),
  action TEXT NOT NULL CHECK (action IN (
    'team_created', 'member_invited', 'invitation_revoked', 'member_joined',
    'member_removed', 'role_changed'
  )),
  role TEXT CHECK (role IN ('owner', 'admin', 'member', 'viewer')),
  at TEXT NOT NULL
);
CREATE INDEX team_audit_history ON team_audit(team_id, at DESC, id DESC);

CREATE TABLE account_usage (
  account_id TEXT NOT NULL REFERENCES accounts(id),
  day TEXT NOT NULL,
  tokens INTEGER NOT NULL CHECK (tokens >= 0),
  PRIMARY KEY (account_id, day)
);
CREATE INDEX account_usage_day ON account_usage(day);
CREATE TABLE team_usage (
  team_id TEXT NOT NULL REFERENCES teams(id),
  day TEXT NOT NULL,
  tokens INTEGER NOT NULL CHECK (tokens >= 0),
  PRIMARY KEY (team_id, day)
);
CREATE INDEX team_usage_day ON team_usage(day);
CREATE TABLE usage_receipts (
  id TEXT NOT NULL UNIQUE,
  account_id TEXT NOT NULL REFERENCES accounts(id),
  request_id TEXT NOT NULL,
  team_id TEXT REFERENCES teams(id),
  day TEXT NOT NULL,
  reserved INTEGER NOT NULL CHECK (reserved > 0),
  actual INTEGER CHECK (actual >= 0 AND actual <= reserved),
  PRIMARY KEY (account_id, request_id)
);
CREATE INDEX usage_receipts_day ON usage_receipts(day);

CREATE TABLE stripe_checkouts (
  id TEXT PRIMARY KEY,
  account_id TEXT NOT NULL REFERENCES accounts(id),
  plan TEXT NOT NULL CHECK (plan IN ('pro', 'team')),
  created_at TEXT NOT NULL,
  stripe_session TEXT UNIQUE,
  closed_at TEXT
);
CREATE UNIQUE INDEX stripe_checkouts_pending ON stripe_checkouts(account_id) WHERE closed_at IS NULL;

CREATE TABLE stripe_events (
  id TEXT PRIMARY KEY,
  received_at TEXT NOT NULL
);
CREATE INDEX stripe_events_retention ON stripe_events(received_at);

CREATE TABLE rate_limits (
  bucket TEXT NOT NULL,
  window_end TEXT NOT NULL,
  hits INTEGER NOT NULL CHECK (hits > 0),
  PRIMARY KEY (bucket, window_end)
);
CREATE INDEX rate_limits_expiration ON rate_limits(window_end);

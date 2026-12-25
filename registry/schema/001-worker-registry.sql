-- L-Web Worker Registry schema v1 (SQLite).
-- Public discovery metadata only. Never store private keys, job payloads, or secrets here.
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS workers (
  worker_id TEXT PRIMARY KEY,
  public_key BLOB NOT NULL,
  identity_algorithm TEXT NOT NULL CHECK (identity_algorithm = 'Ed25519'),
  created_at_ms INTEGER NOT NULL CHECK (created_at_ms > 0),
  last_seen_at_ms INTEGER,
  record_version INTEGER NOT NULL DEFAULT 1 CHECK (record_version > 0),
  record_digest TEXT NOT NULL,
  revoked_at_ms INTEGER,
  revocation_reason TEXT
);

CREATE TABLE IF NOT EXISTS worker_capabilities (
  worker_id TEXT NOT NULL REFERENCES workers(worker_id) ON DELETE CASCADE,
  capability TEXT NOT NULL,
  capability_version TEXT NOT NULL,
  enabled INTEGER NOT NULL CHECK (enabled IN (0,1)),
  constraints_json TEXT NOT NULL DEFAULT '{}',
  PRIMARY KEY (worker_id, capability)
);

CREATE TABLE IF NOT EXISTS worker_transports (
  worker_id TEXT NOT NULL REFERENCES workers(worker_id) ON DELETE CASCADE,
  transport_id TEXT NOT NULL,
  transport_kind TEXT NOT NULL,
  endpoint_hint TEXT,
  state TEXT NOT NULL CHECK (state IN ('available','unavailable','unknown')),
  observed_at_ms INTEGER NOT NULL,
  expires_at_ms INTEGER NOT NULL,
  metadata_json TEXT NOT NULL DEFAULT '{}',
  PRIMARY KEY (worker_id, transport_id)
);

CREATE TABLE IF NOT EXISTS worker_leases (
  worker_id TEXT PRIMARY KEY REFERENCES workers(worker_id) ON DELETE CASCADE,
  state TEXT NOT NULL CHECK (state IN ('online','busy','draining','offline')),
  issued_at_ms INTEGER NOT NULL,
  expires_at_ms INTEGER NOT NULL,
  sequence INTEGER NOT NULL CHECK (sequence > 0),
  signed_record BLOB NOT NULL
);

CREATE TABLE IF NOT EXISTS peer_links (
  local_worker_id TEXT NOT NULL REFERENCES workers(worker_id) ON DELETE CASCADE,
  remote_worker_id TEXT NOT NULL,
  transport_id TEXT NOT NULL,
  state TEXT NOT NULL CHECK (state IN ('connecting','connected','degraded','closed','failed')),
  connected_at_ms INTEGER,
  last_message_at_ms INTEGER,
  failure_code TEXT,
  PRIMARY KEY (local_worker_id, remote_worker_id, transport_id)
);

CREATE TABLE IF NOT EXISTS jobs (
  job_id TEXT PRIMARY KEY,
  requester_worker_id TEXT NOT NULL REFERENCES workers(worker_id),
  assigned_worker_id TEXT REFERENCES workers(worker_id),
  workload TEXT NOT NULL,
  state TEXT NOT NULL CHECK (state IN ('offered','accepted','running','completed','rejected','failed','expired','cancelled')),
  created_at_ms INTEGER NOT NULL,
  updated_at_ms INTEGER NOT NULL,
  expires_at_ms INTEGER NOT NULL,
  result_digest TEXT,
  failure_code TEXT
);

CREATE TABLE IF NOT EXISTS registry_events (
  event_id TEXT PRIMARY KEY,
  subject_worker_id TEXT NOT NULL,
  event_type TEXT NOT NULL,
  sequence INTEGER NOT NULL CHECK (sequence > 0),
  occurred_at_ms INTEGER NOT NULL,
  expires_at_ms INTEGER,
  payload_json TEXT NOT NULL,
  signature BLOB NOT NULL,
  UNIQUE(subject_worker_id, sequence)
);

CREATE INDEX IF NOT EXISTS idx_workers_seen ON workers(last_seen_at_ms);
CREATE INDEX IF NOT EXISTS idx_leases_expiry ON worker_leases(expires_at_ms);
CREATE INDEX IF NOT EXISTS idx_transports_expiry ON worker_transports(expires_at_ms);
CREATE INDEX IF NOT EXISTS idx_jobs_assigned_state ON jobs(assigned_worker_id, state);
CREATE INDEX IF NOT EXISTS idx_events_subject_sequence ON registry_events(subject_worker_id, sequence);

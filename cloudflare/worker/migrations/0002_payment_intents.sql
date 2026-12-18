-- Payment lifecycle is mutable in payment_intents; the wallet ledger is posted-only and append-only.
CREATE TABLE IF NOT EXISTS payment_intents (
  id TEXT PRIMARY KEY,
  provider TEXT NOT NULL,
  provider_reference TEXT NOT NULL,
  idempotency_key TEXT NOT NULL UNIQUE,
  owner_id TEXT NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  currency TEXT NOT NULL CHECK(length(currency)=3),
  amount_minor INTEGER NOT NULL CHECK(amount_minor>0),
  purpose TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','processing','succeeded','failed','cancelled','refunded')),
  provider_event_id TEXT UNIQUE,
  metadata_json TEXT NOT NULL DEFAULT '{}',
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  UNIQUE(provider,provider_reference)
);
CREATE INDEX IF NOT EXISTS payment_intents_owner_idx ON payment_intents(owner_id,created_at DESC);
CREATE INDEX IF NOT EXISTS payment_intents_status_idx ON payment_intents(status,created_at);

CREATE TRIGGER IF NOT EXISTS wallet_ledger_posted_only
BEFORE INSERT ON wallet_ledger
WHEN NEW.status <> 'posted'
BEGIN
  SELECT RAISE(ABORT, 'only finalized posted entries may enter the wallet ledger');
END;

CREATE TABLE IF NOT EXISTS app_state (
  id INTEGER PRIMARY KEY,
  version BIGINT NOT NULL DEFAULT 1,
  payload JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO app_state (id, version, payload)
VALUES (1, 1, '{}'::jsonb)
ON CONFLICT (id) DO NOTHING;

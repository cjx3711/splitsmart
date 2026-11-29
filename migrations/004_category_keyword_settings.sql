-- Private account preferences, never included in shared person/expense payloads.
-- Absence means starter rules; a saved empty list stays empty across releases.
CREATE TABLE category_keyword_settings (
  user_id TEXT NOT NULL PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  enabled INTEGER NOT NULL CHECK (enabled IN (0, 1)),
  rules TEXT NOT NULL CHECK (json_valid(rules)),
  revision INTEGER NOT NULL CHECK (revision > 0)
) STRICT;

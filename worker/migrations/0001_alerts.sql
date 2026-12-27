-- The alerts people set in the app. Nothing here but the push token and the
-- alert itself. Times are milliseconds since 1970.
CREATE TABLE alerts (
  id TEXT PRIMARY KEY,
  token TEXT NOT NULL,
  bridge TEXT NOT NULL,
  mode TEXT NOT NULL,
  below INTEGER NOT NULL,
  lang TEXT NOT NULL,
  already INTEGER NOT NULL, -- 1 if the wait was already that low when it was set
  created INTEGER NOT NULL,
  expires INTEGER NOT NULL
);
CREATE INDEX alerts_token ON alerts (token);

-- Notifications sent, kept only until the push service says what became of them.
CREATE TABLE sent (
  ticket TEXT PRIMARY KEY,
  token TEXT NOT NULL,
  at INTEGER NOT NULL
);

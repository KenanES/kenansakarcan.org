-- One row per visitor per day: a salted hash, never the IP. Rows older than a day are deleted.
CREATE TABLE IF NOT EXISTS seen (day TEXT NOT NULL, h TEXT NOT NULL, PRIMARY KEY (day, h));
-- Running totals: visitors per city (country, state/region, city), with the city's approximate position.
CREATE TABLE IF NOT EXISTS places (
  country TEXT NOT NULL, region TEXT NOT NULL, city TEXT NOT NULL,
  lat REAL, lon REAL, n INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (country, region, city)
);
-- Who has a page open right now: the same scrambled code and the last time it was heard from.
CREATE TABLE IF NOT EXISTS live (h TEXT PRIMARY KEY, t INTEGER NOT NULL);

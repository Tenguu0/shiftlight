-- Shiftlight schema. Netlify Database applies this migration on deploy.
CREATE TABLE IF NOT EXISTS entries (
  id          BIGSERIAL PRIMARY KEY,
  kind        TEXT NOT NULL CHECK (kind IN ('handover','win','watch','lesson')),
  title       TEXT NOT NULL CHECK (char_length(title) BETWEEN 3 AND 90),
  detail      TEXT NOT NULL DEFAULT '' CHECK (char_length(detail) <= 600),
  tag         TEXT NOT NULL DEFAULT 'general' CHECK (char_length(tag) BETWEEN 1 AND 24),
  author      TEXT NOT NULL DEFAULT 'Anonymous' CHECK (char_length(author) BETWEEN 1 AND 32),
  energy      SMALLINT NOT NULL DEFAULT 3 CHECK (energy BETWEEN 1 AND 5),
  owner_hash  TEXT NOT NULL DEFAULT '',
  is_seed     BOOLEAN NOT NULL DEFAULT FALSE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS entries_created_idx ON entries (created_at DESC);
CREATE INDEX IF NOT EXISTS entries_kind_idx    ON entries (kind);
CREATE INDEX IF NOT EXISTS entries_tag_idx     ON entries (tag);

-- Seed board so judges see a living log on first load, not an empty page.
-- These are illustrative sample entries, labelled as samples in the UI.
INSERT INTO entries (kind, title, detail, tag, author, energy, owner_hash, is_seed, created_at) VALUES
  ('handover','Night shift: feeder 3 is stable again','Load back to normal after the 02:10 dip. Watch the temperature trend on transformer B before noon.','grid','Rani · night desk',3,'seed',TRUE, now() - interval '5 hours'),
  ('watch','Rain cell moving in from the coast','Radar shows heavy rain around 16:00. Crews on standby, spare insulators already loaded.','weather','Rani · night desk',4,'seed',TRUE, now() - interval '9 hours'),
  ('win','Zero unplanned outages this week','First clean week since October. The new switching checklist is doing its job.','team','Bagas · ops',5,'seed',TRUE, now() - interval '1 day'),
  ('lesson','Label both ends of every cable','Spent 40 minutes tracing one unlabelled lead. Ten seconds of tape would have saved the hour.','craft','Bagas · ops',2,'seed',TRUE, now() - interval '1 day 6 hours'),
  ('handover','Generator test moved to Thursday','Fuel delivery confirmed for Wednesday evening. Do not start the test before the delivery note is signed.','plant','Sari · morning desk',3,'seed',TRUE, now() - interval '2 days'),
  ('win','New operator passed solo assessment','Dimas handled a full switching sequence alone, calmly, first try. Roster pressure eases next month.','team','Sari · morning desk',5,'seed',TRUE, now() - interval '3 days'),
  ('watch','Battery bank B voltage drifting','Down 0.4V over two weeks. Not urgent, but put it on the January maintenance list now.','plant','Rani · night desk',3,'seed',TRUE, now() - interval '4 days'),
  ('lesson','Write the handover for a tired reader','Short lines. Numbers first. The next shift reads this at 3 a.m. — write like it.','craft','Bagas · ops',4,'seed',TRUE, now() - interval '5 days'),
  ('handover','All quiet on the river crossing','Water level normal, access road dry. Next inspection due after the holiday week.','grid','Sari · morning desk',4,'seed',TRUE, now() - interval '6 days')
ON CONFLICT DO NOTHING;

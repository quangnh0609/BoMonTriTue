-- Keep Codex output out of development_note, which every member can read.
CREATE TABLE bmt.note_cloud_run (
 id uuid PRIMARY KEY,
 note_id integer NOT NULL REFERENCES bmt.development_note(id) ON DELETE CASCADE,
 revision integer NOT NULL,
 actor_id integer NOT NULL,
 kind text NOT NULL CHECK (kind IN ('analysis','coding')),
 proposal uuid REFERENCES bmt.note_cloud_run(id),
 state text NOT NULL DEFAULT 'queued'
   CHECK (state IN ('queued','running','testing','review','ready','failed')),
 run_id text UNIQUE,
 source_sha text,
 result text CHECK (length(result) BETWEEN 1 AND 12000),
 created_at timestamptz NOT NULL DEFAULT now(),
 expires_at timestamptz NOT NULL DEFAULT now()+interval '75 minutes',
 CHECK ((kind='coding')=(proposal IS NOT NULL))
);
CREATE INDEX note_cloud_history ON bmt.note_cloud_run(note_id,revision,created_at DESC);
CREATE UNIQUE INDEX note_cloud_active ON bmt.note_cloud_run(note_id)
 WHERE state IN ('queued','running','testing');
CREATE INDEX note_cloud_cost ON bmt.note_cloud_run(created_at);
REVOKE ALL ON bmt.note_cloud_run FROM PUBLIC;

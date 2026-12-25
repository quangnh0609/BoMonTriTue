-- One revocable machine credential. Only its digest is stored.
CREATE TABLE bmt.note_progress_access (
 singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
 token_sha256 text NOT NULL CHECK (token_sha256 ~ '^[0-9a-f]{64}$'),
 issued_at timestamptz NOT NULL DEFAULT now(),
 enabled boolean NOT NULL DEFAULT true
);
REVOKE ALL ON bmt.note_progress_access FROM PUBLIC;

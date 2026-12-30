CREATE EXTENSION IF NOT EXISTS btree_gist;
ALTER TABLE appointments DROP CONSTRAINT IF EXISTS no_overlap;
ALTER TABLE appointments ADD CONSTRAINT no_overlap
EXCLUDE USING gist (doctor_id WITH =, tstzrange(starts_at, ends_at) WITH &&)
WHERE (status <> 'cancelled');

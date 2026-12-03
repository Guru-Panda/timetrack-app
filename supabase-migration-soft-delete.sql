-- Soft-delete for profiles. Run this in Supabase SQL editor.
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS removed_at timestamptz;
CREATE INDEX IF NOT EXISTS profiles_removed_at_idx ON profiles (removed_at);

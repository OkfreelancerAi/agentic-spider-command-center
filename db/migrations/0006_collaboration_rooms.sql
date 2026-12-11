BEGIN;

CREATE TABLE IF NOT EXISTS collab_rooms (
  id UUID PRIMARY KEY,
  title TEXT NOT NULL CHECK (char_length(title) BETWEEN 1 AND 80),
  invite_code_hash TEXT NOT NULL,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS collab_members (
  id UUID PRIMARY KEY,
  room_id UUID NOT NULL REFERENCES collab_rooms(id) ON DELETE CASCADE,
  display_name TEXT NOT NULL CHECK (char_length(display_name) BETWEEN 1 AND 40),
  access_token_hash TEXT NOT NULL UNIQUE,
  joined_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS collab_messages (
  id BIGSERIAL PRIMARY KEY,
  room_id UUID NOT NULL REFERENCES collab_rooms(id) ON DELETE CASCADE,
  member_id UUID NOT NULL REFERENCES collab_members(id) ON DELETE CASCADE,
  body TEXT NOT NULL CHECK (char_length(body) BETWEEN 1 AND 2000),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS collab_messages_room_created_idx
  ON collab_messages(room_id, created_at DESC);
CREATE INDEX IF NOT EXISTS collab_rooms_expiry_idx
  ON collab_rooms(expires_at);

COMMIT;

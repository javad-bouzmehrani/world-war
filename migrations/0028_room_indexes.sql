-- The room list counts seats per room, and the lobby reads them ordered by join
-- time; without this index every poll scans the whole member table.
CREATE INDEX IF NOT EXISTS idx_room_members_room ON room_members (room_id, joined_at);

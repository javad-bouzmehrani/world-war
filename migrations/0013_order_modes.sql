-- A request names every route it will accept — sea, land, air or any mix — and
-- whoever accepts it picks one of those. Old rows keep the single mode they had.
ALTER TABLE commodity_orders ADD COLUMN modes TEXT NOT NULL DEFAULT '';

UPDATE commodity_orders SET modes = mode WHERE modes = '';

-- Silos got bigger: one hole in the ground now hides 50 airframes, so both the
-- fresh-install default and every silo already dug move to the same number.

UPDATE missile_silos SET capacity = 50 WHERE capacity <> 50;

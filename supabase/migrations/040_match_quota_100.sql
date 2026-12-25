-- 040: the storage quota of a club goes from 200 to 100 matches (product owner 2026-12-25, SYS-SHARE-27). New clubs get
-- 100; a club still at the old default of 200 gets 100 too; a quota set by the platform administrator (any other value)
-- is kept. A club that already keeps more than 100 matches keeps them all (a match that exists is never refused) but
-- cannot add a new one until it deletes some.

alter table public.clubs alter column match_quota set default 100;
update public.clubs set match_quota = 100 where match_quota = 200;

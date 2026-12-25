-- pgTAP: migration 040: a new club keeps at most 100 matches by default.
begin;
select plan(2);

select is((select column_default from information_schema.columns
  where table_schema = 'public' and table_name = 'clubs' and column_name = 'match_quota'), '100',
  'the default quota of a club is 100 matches');
select is((select count(*)::int from public.clubs where match_quota = 200), 0, 'no club is left at the old default of 200');

select * from finish();
rollback;

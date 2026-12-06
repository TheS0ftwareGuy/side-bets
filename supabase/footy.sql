-- ---------------------------------------------------------------------------
-- Update 3: Matchday. Premier League and Champions League games, bets against
-- the bank. The footy-sync function fills fx_matches from the sports data feeds
-- (fixtures, scores, odds); players bring games to their group and bet on them
-- through fx_bet, which locks the bank's current odds. Results settle from the
-- final score, so nobody votes. Run after pool.sql. Safe to re-run.
-- ---------------------------------------------------------------------------

-- every game we know about, shared by all groups; only the sync function writes here
create table if not exists public.fx_matches (
  id text primary key check (id ~ '^[A-Za-z0-9_.:@+~-]{1,200}$'),
  league text not null,
  kickoff timestamptz not null,
  status text not null default 'NS',
  data jsonb not null check (pg_column_size(data) < 60000),
  updated_at timestamptz not null default now()
);
create index if not exists fx_matches_kickoff_idx on public.fx_matches (kickoff);
alter table public.fx_matches enable row level security;
drop policy if exists fx_matches_read on public.fx_matches;
create policy fx_matches_read on public.fx_matches for select to authenticated using (true);
revoke all on public.fx_matches from anon, authenticated;
grant select on public.fx_matches to authenticated;

-- the sync function's own bookkeeping (last runs, API calls used today); nobody else can see it
create table if not exists public.fx_sync (id int primary key default 1 check (id = 1), data jsonb not null default '{}'::jsonb);
insert into public.fx_sync (id) values (1) on conflict do nothing;
alter table public.fx_sync enable row level security;
revoke all on public.fx_sync from anon, authenticated;

-- games a group has picked to bet on
create table if not exists public.fx_games (
  id text primary key,
  group_id uuid not null references public.groups on delete cascade,
  match_id text not null references public.fx_matches on delete cascade,
  data jsonb not null check (pg_column_size(data) < 4000),
  created_at timestamptz not null default now(),
  unique (group_id, match_id)
);
create index if not exists fx_games_group_idx on public.fx_games (group_id);

-- bets against the bank; only fx_bet writes them, so the odds always come from the bank
create table if not exists public.fx_bets (
  id text primary key,
  group_id uuid not null references public.groups on delete cascade,
  match_id text not null references public.fx_matches on delete cascade,
  member_id text not null,
  data jsonb not null check (pg_column_size(data) < 4000),
  created_at timestamptz not null default now()
);
create index if not exists fx_bets_group_idx on public.fx_bets (group_id);
create index if not exists fx_bets_match_idx on public.fx_bets (match_id);

-- the group's id and the game's id make a picked game's id, so each game is picked once per group
create or replace function public.fx_games_derive() returns trigger
language plpgsql as $$
begin
  new.match_id := new.data ->> 'matchId';
  if new.match_id is null or new.id <> new.group_id::text || '--' || new.match_id then raise exception 'bad game'; end if;
  if tg_op = 'UPDATE' then raise exception 'not allowed'; end if;
  new.data := new.data || jsonb_build_object('at', public.rl_now_ms());
  return new;
end $$;
drop trigger if exists fx_games_derive on public.fx_games;
create trigger fx_games_derive before insert or update on public.fx_games for each row execute function public.fx_games_derive();

alter table public.fx_games enable row level security;
alter table public.fx_bets enable row level security;
drop policy if exists fx_games_read on public.fx_games;
create policy fx_games_read on public.fx_games for select to authenticated using (public.is_member(group_id));
drop policy if exists fx_games_insert on public.fx_games;
create policy fx_games_insert on public.fx_games for insert to authenticated
  with check (public.can_act_as(group_id, data ->> 'by')
              and exists (select 1 from public.fx_matches x where x.id = fx_games.match_id
                          and x.kickoff > now() - interval '3 hours' and not coalesce((x.data ->> 'void')::boolean, false)));
drop policy if exists fx_bets_read on public.fx_bets;
create policy fx_bets_read on public.fx_bets for select to authenticated using (public.is_member(group_id));
revoke all on public.fx_games, public.fx_bets from anon, authenticated;
grant select, insert on public.fx_games to authenticated;
grant select on public.fx_bets to authenticated;

-- the score predictor: call the exact score before kickoff, for bragging rights (no coins).
-- Calls stay secret until kickoff.
create table if not exists public.fx_preds (
  id text primary key,
  group_id uuid not null references public.groups on delete cascade,
  match_id text not null references public.fx_matches on delete cascade,
  member_id text not null,
  data jsonb not null check (pg_column_size(data) < 2000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists fx_preds_group_idx on public.fx_preds (group_id);
create or replace function public.fx_preds_derive() returns trigger
language plpgsql as $$
begin
  new.match_id := new.data ->> 'matchId';
  new.member_id := new.data ->> 'member';
  if new.id <> new.group_id::text || '--' || new.match_id || '--' || new.member_id then raise exception 'bad call'; end if;
  if not (coalesce((new.data ->> 'h')::int, -1) between 0 and 20 and coalesce((new.data ->> 'a')::int, -1) between 0 and 20) then raise exception 'Pick a score.'; end if;
  new.data := new.data || jsonb_build_object('at', public.rl_now_ms());
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists fx_preds_derive on public.fx_preds;
create trigger fx_preds_derive before insert or update on public.fx_preds for each row execute function public.fx_preds_derive();
alter table public.fx_preds enable row level security;
drop policy if exists fx_preds_read on public.fx_preds;
create policy fx_preds_read on public.fx_preds for select to authenticated
  using (public.is_member(group_id) and (public.can_act_as(group_id, member_id)
    or exists (select 1 from public.fx_matches x where x.id = fx_preds.match_id and x.kickoff <= now())));
drop policy if exists fx_preds_write on public.fx_preds;
create policy fx_preds_write on public.fx_preds for insert to authenticated
  with check (public.can_act_as(group_id, data ->> 'member')
              and exists (select 1 from public.fx_matches x where x.id = (data ->> 'matchId') and x.kickoff > now() and x.status in ('NS', 'TBD')));
drop policy if exists fx_preds_change on public.fx_preds;
create policy fx_preds_change on public.fx_preds for update to authenticated
  using (public.can_act_as(group_id, member_id) and exists (select 1 from public.fx_matches x where x.id = fx_preds.match_id and x.kickoff > now()))
  with check (public.can_act_as(group_id, data ->> 'member')
              and exists (select 1 from public.fx_matches x where x.id = (data ->> 'matchId') and x.kickoff > now() and x.status in ('NS', 'TBD')));
revoke all on public.fx_preds from anon, authenticated;
grant select, insert, update on public.fx_preds to authenticated;

-- place a bet at the bank's current odds. Betting closes 5 minutes before kickoff; one pick per person per game.
create or replace function public.fx_bet(p_group uuid, p_member text, p_match text, p_pick text, p_amount int) returns jsonb
language plpgsql security definer set search_path = public as $$
declare x record; o numeric; pr numeric; d jsonb; bid text; prev text;
begin
  if not public.can_act_as(p_group, p_member) then raise exception 'not allowed'; end if;
  select * into x from fx_matches where id = p_match;
  if not found then raise exception 'That game isn''t on the board.'; end if;
  if coalesce((x.data ->> 'void')::boolean, false) or x.status not in ('NS', 'TBD') then raise exception 'Betting on this game is closed.'; end if;
  if now() >= x.kickoff - interval '5 minutes' then raise exception 'Betting closed 5 minutes before kickoff.'; end if;
  if p_pick not in ('h', 'd', 'a') then raise exception 'Pick a win, a draw or a loss.'; end if;
  if p_amount is null or p_amount < 10 then raise exception 'The minimum is 10 coins.'; end if;
  if p_amount > 1000000 then raise exception 'That''s too many coins.'; end if;
  o := (x.data -> 'odds' ->> p_pick)::numeric;
  if x.data -> 'boost' ->> 'pick' = p_pick then o := greatest(o, (x.data -> 'boost' ->> 'odds')::numeric); end if;
  if o is null or o < 1 then raise exception 'The odds for this game aren''t in yet.'; end if;
  select data ->> 'pick' into prev from fx_bets where group_id = p_group and match_id = p_match and member_id = p_member limit 1;
  if prev is not null and prev <> p_pick then raise exception 'You already picked this game. You can only add to the same pick.'; end if;
  pr := (x.data -> 'probs' ->> p_pick)::numeric;
  bid := 'fb_' || replace(gen_random_uuid()::text, '-', '');
  d := jsonb_build_object('matchId', p_match, 'member', p_member, 'pick', p_pick, 'amount', p_amount,
                          'odds', o, 'prob', pr, 'boost', coalesce(x.data -> 'boost' ->> 'pick' = p_pick, false), 'at', public.rl_now_ms());
  insert into fx_bets (id, group_id, match_id, member_id, data) values (bid, p_group, p_match, p_member, d);
  insert into fx_games (id, group_id, match_id, data)
  values (p_group::text || '--' || p_match, p_group, p_match, jsonb_build_object('matchId', p_match, 'by', p_member))
  on conflict (id) do nothing;
  return d || jsonb_build_object('id', bid);
end $$;
revoke execute on function public.fx_bet(uuid, text, text, text, int) from public, anon;
grant execute on function public.fx_bet(uuid, text, text, text, int) to authenticated;

-- the sync function writes games through these (with the service key); nobody else can call them
create or replace function public.fx_upsert(p_rows jsonb) returns int
language plpgsql security definer set search_path = public as $$
declare r jsonb; n int := 0;
begin
  for r in select * from jsonb_array_elements(coalesce(p_rows, '[]'::jsonb)) loop
    insert into fx_matches as m (id, league, kickoff, status, data, updated_at)
    values (r ->> 'id', coalesce(r ->> 'league', '?'), to_timestamp((r ->> 'kickoff')::bigint / 1000.0), coalesce(r ->> 'status', 'NS'), r, now())
    on conflict (id) do update set
      league = excluded.league,
      kickoff = excluded.kickoff,
      status = excluded.status,
      -- once a game is called off it stays called off, so bets on it stay refunded
      data = m.data || excluded.data || case when coalesce((m.data ->> 'void')::boolean, false) then '{"void":true}'::jsonb else '{}'::jsonb end,
      updated_at = now();
    n := n + 1;
  end loop;
  return n;
end $$;
-- odds only move before betting closes; a locked bet keeps the odds it got
create or replace function public.fx_set_odds(p_rows jsonb) returns int
language plpgsql security definer set search_path = public as $$
declare r jsonb; n int := 0;
begin
  for r in select * from jsonb_array_elements(coalesce(p_rows, '[]'::jsonb)) loop
    update fx_matches set data = data || jsonb_build_object('probs', r -> 'probs', 'odds', r -> 'odds', 'oddsAt', r -> 'oddsAt', 'books', r -> 'books')
    where id = r ->> 'id' and kickoff > now() + interval '5 minutes' and status in ('NS', 'TBD');
    if found then n := n + 1; end if;
  end loop;
  return n;
end $$;
-- Vinnie's daily boost: one juicier price a day, set by the sync function before betting closes
create or replace function public.fx_set_boost(p_rows jsonb) returns int
language plpgsql security definer set search_path = public as $$
declare r jsonb; n int := 0;
begin
  for r in select * from jsonb_array_elements(coalesce(p_rows, '[]'::jsonb)) loop
    update fx_matches set data = data || jsonb_build_object('boost', r -> 'boost')
    where id = r ->> 'id' and kickoff > now() + interval '5 minutes' and status in ('NS', 'TBD');
    if found then n := n + 1; end if;
  end loop;
  return n;
end $$;
-- one run at a time, at most once every p_gap_ms; returns the saved state, or null when it's too soon
create or replace function public.fx_sync_claim(p_gap_ms bigint) returns jsonb
language plpgsql security definer set search_path = public as $$
declare d jsonb;
begin
  update fx_sync set data = data || jsonb_build_object('runAt', public.rl_now_ms())
  where id = 1 and coalesce((data ->> 'runAt')::bigint, 0) < public.rl_now_ms() - p_gap_ms
  returning data into d;
  return d;
end $$;
create or replace function public.fx_sync_save(p_state jsonb) returns void
language sql security definer set search_path = public as $$
  update fx_sync set data = data || p_state where id = 1;
$$;
revoke execute on function public.fx_upsert(jsonb) from public, anon, authenticated;
revoke execute on function public.fx_set_odds(jsonb) from public, anon, authenticated;
revoke execute on function public.fx_sync_claim(bigint) from public, anon, authenticated;
revoke execute on function public.fx_sync_save(jsonb) from public, anon, authenticated;
revoke execute on function public.fx_set_boost(jsonb) from public, anon, authenticated;
grant execute on function public.fx_upsert(jsonb), public.fx_set_odds(jsonb), public.fx_set_boost(jsonb), public.fx_sync_claim(bigint), public.fx_sync_save(jsonb) to service_role;
grant all on public.fx_matches, public.fx_sync, public.fx_games, public.fx_bets, public.fx_preds to service_role;

do $$ begin
  alter publication supabase_realtime add table public.fx_matches;
exception when duplicate_object then null; end $$;
do $$ begin
  alter publication supabase_realtime add table public.fx_games;
exception when duplicate_object then null; end $$;
do $$ begin
  alter publication supabase_realtime add table public.fx_bets;
exception when duplicate_object then null; end $$;
do $$ begin
  alter publication supabase_realtime add table public.fx_preds;
exception when duplicate_object then null; end $$;

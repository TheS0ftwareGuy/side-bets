-- ---------------------------------------------------------------------------
-- Update 3: the Survivor jackpot. A group agrees to a run, everyone buys in, and
-- each round you pick one team to win. Lose and you're out. Last one standing
-- takes the jackpot. Picks stay secret until they lock (5 minutes before that
-- team's kickoff), and only sv_pick can write them. Run after footy.sql.
-- Safe to re-run.
-- ---------------------------------------------------------------------------

-- a run: who's in, the round results so far, buy-backs and the final result (members read and update it)
create table if not exists public.sv_runs (
  id text primary key check (id ~ '^[A-Za-z0-9_.:@+~-]{1,120}$'),
  group_id uuid not null references public.groups on delete cascade,
  data jsonb not null check (pg_column_size(data) < 60000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists sv_runs_group_idx on public.sv_runs (group_id);
alter table public.sv_runs enable row level security;
drop policy if exists sv_runs_read on public.sv_runs;
create policy sv_runs_read on public.sv_runs for select to authenticated using (public.is_member(group_id));
drop policy if exists sv_runs_insert on public.sv_runs;
create policy sv_runs_insert on public.sv_runs for insert to authenticated
  with check (public.is_member(group_id) and data ->> 'status' = 'proposed' and public.can_act_as(group_id, data ->> 'createdBy'));
drop policy if exists sv_runs_update on public.sv_runs;
create policy sv_runs_update on public.sv_runs for update to authenticated using (public.is_member(group_id)) with check (public.is_member(group_id));
drop policy if exists sv_runs_delete on public.sv_runs;
create policy sv_runs_delete on public.sv_runs for delete to authenticated
  using (public.is_member(group_id) and data ->> 'status' in ('proposed', 'declined') and public.can_act_as(group_id, data ->> 'createdBy'));
revoke all on public.sv_runs from anon, authenticated;
grant select, insert, update, delete on public.sv_runs to authenticated;

-- a run can't be un-started, and who's in can't change once it's going
create or replace function public.sv_runs_guard() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  if tg_op = 'UPDATE' then
    if old.group_id <> new.group_id or old.id <> new.id then raise exception 'not allowed'; end if;
    if old.data ->> 'status' in ('active', 'done') and new.data ->> 'status' in ('proposed', 'declined') then raise exception 'That run has already started.'; end if;
    if old.data ->> 'status' in ('active', 'done') and (old.data -> 'members') is distinct from (new.data -> 'members') then raise exception 'Who is in the run can''t change.'; end if;
  end if;
  return new;
end $$;
drop trigger if exists sv_runs_guard on public.sv_runs;
create trigger sv_runs_guard before insert or update on public.sv_runs for each row execute function public.sv_runs_guard();

-- picks: you see your own; everyone else's appear once that game is 5 minutes from kickoff
create table if not exists public.sv_picks (
  id text primary key,
  group_id uuid not null references public.groups on delete cascade,
  run_id text not null references public.sv_runs on delete cascade,
  member_id text not null,
  match_id text not null references public.fx_matches,
  data jsonb not null check (pg_column_size(data) < 4000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists sv_picks_group_idx on public.sv_picks (group_id);
create index if not exists sv_picks_run_idx on public.sv_picks (run_id);
alter table public.sv_picks enable row level security;
drop policy if exists sv_picks_read on public.sv_picks;
create policy sv_picks_read on public.sv_picks for select to authenticated
  using (public.is_member(group_id) and (public.can_act_as(group_id, member_id)
    or exists (select 1 from public.fx_matches x where x.id = sv_picks.match_id and x.kickoff <= now() + interval '5 minutes')));
revoke all on public.sv_picks from anon, authenticated;
grant select on public.sv_picks to authenticated;

-- make or change a pick. Locks 5 minutes before kickoff, and no team twice (the list resets after 20 teams, and again for the knockouts)
create or replace function public.sv_pick(p_group uuid, p_member text, p_run text, p_round text, p_match text, p_side text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r record; x record; prev record; team text; phase text; pid text; d jsonb; used int;
begin
  if not public.can_act_as(p_group, p_member) then raise exception 'not allowed'; end if;
  select * into r from sv_runs where id = p_run and group_id = p_group;
  if not found then raise exception 'That run doesn''t exist.'; end if;
  if r.data ->> 'status' <> 'active' then raise exception 'That run isn''t going right now.'; end if;
  if not (r.data -> 'members') ? p_member then raise exception 'You''re not in this run.'; end if;
  if p_side not in ('h', 'a') then raise exception 'Pick a team.'; end if;
  select * into x from fx_matches where id = p_match;
  if not found then raise exception 'That game isn''t on the board.'; end if;
  if x.league <> r.data ->> 'league' or coalesce(x.data ->> 'rk', '') <> p_round then raise exception 'That game isn''t in this round.'; end if;
  if coalesce((x.data ->> 'void')::boolean, false) or x.status not in ('NS', 'TBD') or now() >= x.kickoff - interval '5 minutes' then
    raise exception 'That game has locked.';
  end if;
  team := x.data -> (case when p_side = 'h' then 'home' else 'away' end) ->> 'name';
  phase := case when p_round like 'cl-ko-%' then 'ko' else 'lg' end;
  pid := p_run || '--' || p_member || '--' || p_round;
  select p.*, m.kickoff as ko into prev from sv_picks p join fx_matches m on m.id = p.match_id where p.id = pid;
  if found and now() >= prev.ko - interval '5 minutes' and prev.match_id <> p_match then raise exception 'Your pick for this round has locked.'; end if;
  select count(distinct data ->> 'team') into used from sv_picks where run_id = p_run and member_id = p_member and coalesce(data ->> 'phase', 'lg') = phase and id <> pid;
  if used < 20 and exists (select 1 from sv_picks where run_id = p_run and member_id = p_member and id <> pid
                           and coalesce(data ->> 'phase', 'lg') = phase and data ->> 'team' = team) then
    raise exception 'You''ve already used %. Pick a team you haven''t used yet.', team;
  end if;
  d := jsonb_build_object('runId', p_run, 'member', p_member, 'round', p_round, 'matchId', p_match, 'side', p_side, 'team', team, 'phase', phase, 'at', public.rl_now_ms());
  insert into sv_picks (id, group_id, run_id, member_id, match_id, data) values (pid, p_group, p_run, p_member, p_match, d)
  on conflict (id) do update set match_id = excluded.match_id, data = excluded.data, updated_at = now();
  return d || jsonb_build_object('id', pid);
end $$;
revoke execute on function public.sv_pick(uuid, text, text, text, text, text) from public, anon;
grant execute on function public.sv_pick(uuid, text, text, text, text, text) to authenticated;
grant all on public.sv_runs, public.sv_picks to service_role;

-- runs get updated a bit at a time (agreeing, round results, buy-backs), so merge_doc learns the table
create or replace function public.merge_doc(p_table text, p_id text, p_patch jsonb) returns void
language plpgsql security invoker set search_path = public as $$
declare n int;
begin
  if p_table not in ('markets', 'trades', 'comments', 'ious', 'seals', 'reveals', 'loans', 'sv_runs') then
    raise exception 'unknown table';
  end if;
  execute format('update public.%I set data = public.jsonb_merge_deep(data, $1) where id = $2', p_table)
    using p_patch, p_id;
  get diagnostics n = row_count;
  if n = 0 then raise exception 'not found or not allowed'; end if;
end $$;

do $$ begin
  alter publication supabase_realtime add table public.sv_runs;
exception when duplicate_object then null; end $$;
do $$ begin
  alter publication supabase_realtime add table public.sv_picks;
exception when duplicate_object then null; end $$;

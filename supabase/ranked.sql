-- ---------------------------------------------------------------------------
-- Update 3.1: Rocket League Ranked
-- Bets against Vinnie (the bank) and crowd bounties on a tournament. One of each per person per
-- tournament, open until bets close. Prices, ranks and payouts are worked out by the app from the
-- tournaments themselves, so these rows only hold what someone chose and how much.
-- Run after rocket.sql. Safe to re-run.
-- ---------------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['rl_bets', 'rl_bounties'] loop
    execute format($f$
      create table if not exists public.%I (
        id text primary key check (id ~ '^[A-Za-z0-9_.:@+~-]{1,200}$'),
        group_id uuid not null references public.groups on delete cascade,
        tourney_id text not null references public.rl_tourneys on delete cascade,
        member_id text not null,
        data jsonb not null check (pg_column_size(data) < 4000),
        created_at timestamptz not null default now(),
        updated_at timestamptz not null default now()
      )$f$, t);
    execute format('create index if not exists %I on public.%I (group_id)', t || '_group_idx', t);
    execute format('create index if not exists %I on public.%I (tourney_id)', t || '_tourney_idx', t);
  end loop;
end $$;

-- is this person playing in the tournament's lineup?
create or replace function public.rl_plays(tid text, mid text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from rl_tourneys t join rl_cards c on c.id = t.card_id where t.id = tid and mid = any(c.lineup));
$$;
-- open for bets and bounties: the tournament is in this group, unsettled, and bets haven't closed
create or replace function public.rl_can_back(tid text, mid text, g uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from rl_tourneys t join rl_cards c on c.id = t.card_id
    where t.id = tid and t.group_id = g and not t.resolved and now() < t.close_at and c.status = 'active'
  ) and exists (select 1 from members where id = mid and group_id = g and not gone);
$$;

-- check the row and copy its columns from the app's JSON; the server's clock stamps it
create or replace function public.rl_back_derive() returns trigger
language plpgsql as $$
declare k text; p int; a numeric;
begin
  new.tourney_id := new.data ->> 'tourneyId';
  new.member_id := new.data ->> 'member';
  if new.tourney_id is null or new.member_id is null or new.id <> new.tourney_id || '--' || new.member_id then
    raise exception 'bad row';
  end if;
  if tg_op = 'UPDATE' and (new.tourney_id <> old.tourney_id or new.member_id <> old.member_id or new.group_id <> old.group_id) then
    raise exception 'not allowed';
  end if;
  a := (new.data ->> 'amount')::numeric;
  if a is null or a <> floor(a) or a < 10 or a > 1000000 then raise exception 'Bet at least 10 coins.'; end if;
  if tg_table_name = 'rl_bets' then
    k := new.data ->> 'kind'; p := (new.data ->> 'pick')::int;
    if k = 'x' then
      if p is null or p < 0 or p > 5 then raise exception 'Pick a round.'; end if;
    elsif k = 'up' then
      if p is null or p < 1 or p > 5 then raise exception 'Pick how far.'; end if;
    else raise exception 'Pick a bet.'; end if;
    -- players can only back themselves to go further, so losing on purpose never pays
    if k <> 'up' and public.rl_plays(new.tourney_id, new.member_id) then
      raise exception 'You''re playing, so you can only back yourselves to go further.';
    end if;
  else
    p := (new.data ->> 'target')::int;
    if p is null or p < 1 or p > 5 then raise exception 'Pick a target.'; end if;
    if public.rl_plays(new.tourney_id, new.member_id) then raise exception 'You can''t put a bounty on your own team.'; end if;
  end if;
  new.data := jsonb_set(new.data, '{at}', to_jsonb((extract(epoch from now()) * 1000)::bigint));
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists rl_back_derive on public.rl_bets;
create trigger rl_back_derive before insert or update on public.rl_bets for each row execute function public.rl_back_derive();
drop trigger if exists rl_back_derive on public.rl_bounties;
create trigger rl_back_derive before insert or update on public.rl_bounties for each row execute function public.rl_back_derive();

alter table public.rl_bets enable row level security;
alter table public.rl_bounties enable row level security;
do $$
declare t text;
begin
  foreach t in array array['rl_bets', 'rl_bounties'] loop
    execute format('drop policy if exists %I on public.%I', t || '_read', t);
    execute format('create policy %I on public.%I for select to authenticated using (public.is_member(group_id))', t || '_read', t);
    execute format('drop policy if exists %I on public.%I', t || '_insert', t);
    execute format('create policy %I on public.%I for insert to authenticated with check (public.can_act_as(group_id, member_id) and public.rl_can_back(tourney_id, member_id, group_id))', t || '_insert', t);
    execute format('drop policy if exists %I on public.%I', t || '_update', t);
    execute format('create policy %I on public.%I for update to authenticated using (public.can_act_as(group_id, member_id) and public.rl_can_back(tourney_id, member_id, group_id)) with check (public.can_act_as(group_id, member_id) and public.rl_can_back(tourney_id, member_id, group_id))', t || '_update', t);
    execute format('drop policy if exists %I on public.%I', t || '_delete', t);
    execute format('create policy %I on public.%I for delete to authenticated using (public.can_act_as(group_id, member_id) and public.rl_can_back(tourney_id, member_id, group_id))', t || '_delete', t);
  end loop;
end $$;

do $$
declare f text;
begin
  foreach f in array array['public.rl_plays(text, text)', 'public.rl_can_back(text, text, uuid)'] loop
    execute 'revoke execute on function ' || f || ' from public, anon';
    execute 'grant execute on function ' || f || ' to authenticated';
  end loop;
end $$;

revoke all on public.rl_bets, public.rl_bounties from anon;
grant select, insert, update, delete on public.rl_bets, public.rl_bounties to authenticated;
-- Supabase's defaults also hand out truncate, references and trigger; nobody needs those here
revoke truncate, references, trigger on public.rl_bets, public.rl_bounties from authenticated;

do $$
declare t text;
begin
  foreach t in array array['rl_bets', 'rl_bounties'] loop
    begin
      execute format('alter publication supabase_realtime add table public.%I', t);
    exception when duplicate_object then null;
    end;
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- Tournaments set up before Update 3.1 went live can switch to the ranked rules:
-- everyone in the lineup says yes before bets close. Safe to re-run.
-- ---------------------------------------------------------------------------
create or replace function public.rl_rank_vote(p_tid text, p_by text, p_yes boolean) returns jsonb
language plpgsql security definer set search_path = public as $$
declare t rl_tourneys; c rl_cards; yes jsonb; req text[];
begin
  select * into t from rl_tourneys where id = p_tid for update;
  if not found then raise exception 'That tournament is gone.'; end if;
  select * into c from rl_cards where id = t.card_id;
  if not public.can_act_as(t.group_id, p_by) or not (p_by = any(c.lineup)) then raise exception 'Only the players in this lineup can do that.'; end if;
  if t.resolved or now() >= t.close_at then raise exception 'Bets already closed, so it can''t change now.'; end if;
  if coalesce((t.data ->> 'ranked')::boolean, false) then return jsonb_build_object('ranked', true); end if;
  yes := coalesce(t.data -> 'rankYes', '[]'::jsonb);
  if p_yes then
    if not (yes ? p_by) then yes := yes || to_jsonb(p_by); end if;
  else
    yes := (select coalesce(jsonb_agg(x), '[]'::jsonb) from jsonb_array_elements_text(yes) x where x <> p_by);
  end if;
  req := public.rl_required(c);
  if not exists (select 1 from unnest(req) x where not (yes ? x)) then
    update rl_tourneys set data = (data - 'rankYes') || jsonb_build_object('ranked', true, 'rankedAt', public.rl_now_ms()), updated_at = now() where id = t.id;
    return jsonb_build_object('ranked', true);
  end if;
  update rl_tourneys set data = jsonb_set(data, '{rankYes}', yes), updated_at = now() where id = t.id;
  return jsonb_build_object('ranked', false, 'yes', yes);
end $$;
revoke execute on function public.rl_rank_vote(text, text, boolean) from public, anon;
grant execute on function public.rl_rank_vote(text, text, boolean) to authenticated;

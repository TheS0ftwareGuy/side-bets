-- ---------------------------------------------------------------------------
-- Update 2: Rocket League jackpots
-- Cards (one per lineup + mode), tournaments, picks (hidden until bets close)
-- and result reports. Cards and tournaments only change through the server
-- functions below, which use the database clock and check who's asking.
-- Safe to re-run.
-- ---------------------------------------------------------------------------
create table if not exists public.rl_cards (
  id text primary key check (id ~ '^[A-Za-z0-9_.:@+~-]{1,80}$'),
  group_id uuid not null references public.groups on delete cascade,
  mode text not null check (mode in ('2v2', '3v3', 'extra', 'heat')),
  size int not null check (size in (2, 3)),
  lineup text[] not null,
  lineup_key text not null,
  status text not null default 'active' check (status in ('active', 'archived', 'moved')),
  data jsonb not null check (pg_column_size(data) < 20000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists rl_cards_group_idx on public.rl_cards (group_id);
create unique index if not exists rl_cards_one_active on public.rl_cards (group_id, mode, size, lineup_key) where status = 'active';

create table if not exists public.rl_tourneys (
  id text primary key check (id ~ '^[A-Za-z0-9_.:@+~-]{1,80}$'),
  group_id uuid not null references public.groups on delete cascade,
  card_id text not null references public.rl_cards on delete cascade,
  starts_at timestamptz not null,
  close_at timestamptz not null,
  resolved boolean not null default false,
  data jsonb not null check (pg_column_size(data) < 20000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists rl_tourneys_group_idx on public.rl_tourneys (group_id);
create index if not exists rl_tourneys_card_idx on public.rl_tourneys (card_id);
create unique index if not exists rl_tourneys_one_open on public.rl_tourneys (card_id) where not resolved;

do $$
declare t text;
begin
  foreach t in array array['rl_picks', 'rl_reports'] loop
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

-- picks and reports: one row per person per tournament, columns copied from the app's JSON
create or replace function public.rl_row_derive() returns trigger
language plpgsql as $$
declare o int;
begin
  new.tourney_id := new.data ->> 'tourneyId';
  new.member_id := new.data ->> 'member';
  if new.tourney_id is null or new.member_id is null or new.id <> new.tourney_id || '--' || new.member_id then
    raise exception 'bad row';
  end if;
  if tg_op = 'UPDATE' and (new.tourney_id <> old.tourney_id or new.member_id <> old.member_id or new.group_id <> old.group_id) then
    raise exception 'not allowed';
  end if;
  if tg_table_name = 'rl_picks' then
    o := (new.data ->> 'pick')::int;
    if o is null or o < 0 or o > 5 then raise exception 'Pick a round.'; end if;
  else
    o := (new.data ->> 'outcome')::int;
    if o is null or o < 0 or o > 6 then raise exception 'Pick a result.'; end if;
    if new.data ->> 'throwOn' is not null and new.data ->> 'throwOn' = new.member_id then
      raise exception 'You can''t call a throw on yourself.';
    end if;
  end if;
  new.data := jsonb_set(new.data, '{at}', to_jsonb((extract(epoch from now()) * 1000)::bigint));
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists rl_row_derive on public.rl_picks;
create trigger rl_row_derive before insert or update on public.rl_picks for each row execute function public.rl_row_derive();
drop trigger if exists rl_row_derive on public.rl_reports;
create trigger rl_row_derive before insert or update on public.rl_reports for each row execute function public.rl_row_derive();

-- helpers for the rules (security definer so they can read the tournament and card)
create or replace function public.rl_closed(tid text) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select now() >= close_at from rl_tourneys where id = tid), false);
$$;
create or replace function public.rl_can_pick(tid text, mid text, g uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from rl_tourneys t join rl_cards c on c.id = t.card_id
    where t.id = tid and t.group_id = g and not t.resolved and now() < t.close_at
      and c.status = 'active' and mid = any(c.lineup)
  );
$$;
create or replace function public.rl_can_report(tid text, mid text, g uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from rl_tourneys t join rl_cards c on c.id = t.card_id
    where t.id = tid and t.group_id = g and not t.resolved and now() >= t.close_at and mid = any(c.lineup)
  );
$$;

alter table public.rl_cards enable row level security;
alter table public.rl_tourneys enable row level security;
alter table public.rl_picks enable row level security;
alter table public.rl_reports enable row level security;

drop policy if exists rl_cards_read on public.rl_cards;
create policy rl_cards_read on public.rl_cards for select to authenticated using (public.is_member(group_id));
drop policy if exists rl_tourneys_read on public.rl_tourneys;
create policy rl_tourneys_read on public.rl_tourneys for select to authenticated using (public.is_member(group_id));

-- your own pick is always yours to see; everyone else's shows up once bets close
drop policy if exists rl_picks_read on public.rl_picks;
create policy rl_picks_read on public.rl_picks for select to authenticated
  using (public.is_member(group_id) and (public.can_act_as(group_id, member_id) or public.rl_closed(tourney_id)));
drop policy if exists rl_picks_insert on public.rl_picks;
create policy rl_picks_insert on public.rl_picks for insert to authenticated
  with check (public.can_act_as(group_id, member_id) and public.rl_can_pick(tourney_id, member_id, group_id));
drop policy if exists rl_picks_update on public.rl_picks;
create policy rl_picks_update on public.rl_picks for update to authenticated
  using (public.can_act_as(group_id, member_id) and public.rl_can_pick(tourney_id, member_id, group_id))
  with check (public.can_act_as(group_id, member_id) and public.rl_can_pick(tourney_id, member_id, group_id));
drop policy if exists rl_picks_delete on public.rl_picks;
create policy rl_picks_delete on public.rl_picks for delete to authenticated
  using (public.can_act_as(group_id, member_id) and public.rl_can_pick(tourney_id, member_id, group_id));

drop policy if exists rl_reports_read on public.rl_reports;
create policy rl_reports_read on public.rl_reports for select to authenticated using (public.is_member(group_id));
drop policy if exists rl_reports_insert on public.rl_reports;
create policy rl_reports_insert on public.rl_reports for insert to authenticated
  with check (public.can_act_as(group_id, member_id) and public.rl_can_report(tourney_id, member_id, group_id));
drop policy if exists rl_reports_update on public.rl_reports;
create policy rl_reports_update on public.rl_reports for update to authenticated
  using (public.can_act_as(group_id, member_id) and public.rl_can_report(tourney_id, member_id, group_id))
  with check (public.can_act_as(group_id, member_id) and public.rl_can_report(tourney_id, member_id, group_id));

create or replace function public.rl_now_ms() returns bigint language sql stable as $$ select (extract(epoch from now()) * 1000)::bigint $$;

-- lineup members still in the group (people who left don't hold anything up)
create or replace function public.rl_required(c public.rl_cards) returns text[]
language sql stable security definer set search_path = public as $$
  select coalesce(array(select m.id from members m where m.id = any(c.lineup) and m.group_id = c.group_id and not m.gone order by m.id), '{}');
$$;

-- start a tournament (and the card, the first time a lineup plays a mode)
create or replace function public.rl_start(p_group uuid, p_card text, p_new jsonb, p_tid text, p_starts bigint, p_label text, p_by text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  c rl_cards; lu text[]; sz int; md text; st timestamptz; n int;
begin
  if not public.can_act_as(p_group, p_by) then raise exception 'not allowed'; end if;
  if p_new is not null then
    md := p_new ->> 'mode'; sz := (p_new ->> 'size')::int;
    lu := array(select distinct x from jsonb_array_elements_text(p_new -> 'lineup') x order by x);
    if md not in ('2v2', '3v3', 'extra', 'heat') or sz not in (2, 3)
       or (md = '2v2' and sz <> 2) or (md = '3v3' and sz <> 3) then raise exception 'Pick a mode.'; end if;
    if cardinality(lu) < 2 or cardinality(lu) > sz then raise exception 'Pick 2 to % players from the group.', sz; end if;
    if (select count(*) from members where group_id = p_group and id = any(lu) and not gone) <> cardinality(lu) then
      raise exception 'Everyone in the lineup has to be in this group.';
    end if;
    if not (p_by = any(lu)) then raise exception 'You can only start jackpots you play in.'; end if;
    if exists (select 1 from rl_cards where group_id = p_group and mode = md and size = sz and lineup_key = array_to_string(lu, ',') and status = 'active') then
      raise exception 'That lineup already has a jackpot for this mode.';
    end if;
    insert into rl_cards (id, group_id, mode, size, lineup, lineup_key, data)
    values (p_card, p_group, md, sz, lu, array_to_string(lu, ','), jsonb_build_object(
      'mode', md, 'size', sz, 'lineup', to_jsonb(lu), 'randoms', sz - cardinality(lu), 'buyIn', 100,
      'createdBy', p_by, 'createdAt', public.rl_now_ms(), 'status', 'active'));
  end if;
  select * into c from rl_cards where id = p_card and group_id = p_group for update;
  if not found or c.status <> 'active' then raise exception 'That jackpot is closed.'; end if;
  if not (p_by = any(c.lineup)) then raise exception 'Only the players in this lineup can start a tournament.'; end if;
  -- the 48-hour timeout after a 2-player standoff
  if cardinality(public.rl_required(c)) = 2 and exists (
    select 1 from rl_tourneys t join rl_cards k on k.id = t.card_id
    where t.group_id = p_group and t.data -> 'res' ->> 'kind' = 'stalemate'
      and (t.data -> 'res' ->> 'at')::bigint > public.rl_now_ms() - 48 * 3600000
      and k.lineup && c.lineup and cardinality(public.rl_required(k)) = 2
  ) then raise exception 'Someone in this lineup is on a 48-hour 2v2 timeout.'; end if;
  if exists (select 1 from rl_tourneys where card_id = c.id and not resolved) then
    raise exception 'This jackpot already has a tournament going.';
  end if;
  st := to_timestamp(p_starts / 1000.0);
  if st - interval '5 minutes' <= now() then raise exception 'Bets for that tournament have already closed.'; end if;
  if st > now() + interval '3 days' then raise exception 'Pick a tournament in the next couple of days.'; end if;
  insert into rl_tourneys (id, group_id, card_id, starts_at, close_at, data)
  values (p_tid, p_group, c.id, st, st - interval '5 minutes', jsonb_build_object(
    'cardId', c.id, 'startsAt', p_starts, 'label', left(coalesce(p_label, ''), 60), 'createdBy', p_by, 'createdAt', public.rl_now_ms()));
  update rl_cards set data = data - 'move', updated_at = now() where id = c.id;
  return jsonb_build_object('card', c.id, 'tourney', p_tid);
end $$;

-- call off a tournament before bets close (any picks go away with it)
create or replace function public.rl_cancel(p_tid text, p_by text) returns void
language plpgsql security definer set search_path = public as $$
declare t rl_tourneys; c rl_cards;
begin
  select * into t from rl_tourneys where id = p_tid for update;
  if not found then return; end if;
  select * into c from rl_cards where id = t.card_id;
  if not public.can_act_as(t.group_id, p_by) or not (p_by = any(c.lineup)) then raise exception 'not allowed'; end if;
  if t.resolved or now() >= t.close_at then raise exception 'Bets already closed, so it can''t be called off now.'; end if;
  delete from rl_tourneys where id = p_tid;
end $$;

-- settle a tournament when the players' answers allow it. Anyone in the group can ask;
-- the database decides from the reports, so nobody can force a result.
create or replace function public.rl_resolve(p_tid text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  t rl_tourneys; c rl_cards; req text[]; nrep int; npick int; grace boolean; full_ boolean;
  ra jsonb; rb jsonb; ma text; mb text; callab boolean; callba boolean; outs int; o int; res jsonb := null;
begin
  select * into t from rl_tourneys where id = p_tid for update;
  if not found then return null; end if;
  if not public.is_member(t.group_id) then raise exception 'not allowed'; end if;
  if t.resolved then return t.data -> 'res'; end if;
  if now() < t.close_at then return null; end if;
  select * into c from rl_cards where id = t.card_id;
  req := public.rl_required(c);
  select count(*) into npick from rl_picks where tourney_id = t.id;
  select count(*) into nrep from rl_reports where tourney_id = t.id and member_id = any(req);
  grace := now() >= t.starts_at + interval '90 minutes';
  full_ := nrep >= cardinality(req);
  if npick = 0 then
    res := jsonb_build_object('kind', 'void');
  elsif nrep = 0 then
    if now() >= t.starts_at + interval '25 hours' then res := jsonb_build_object('kind', 'void'); end if;
  elsif full_ or grace then
    -- two players: a throw call needs the other person to own up, or it's a standoff
    if cardinality(req) = 2 then
      ma := req[1]; mb := req[2];
      select r.data into ra from rl_reports r where r.tourney_id = t.id and r.member_id = ma;
      select r.data into rb from rl_reports r where r.tourney_id = t.id and r.member_id = mb;
      callab := ra is not null and ra ->> 'throwOn' = mb;
      callba := rb is not null and rb ->> 'throwOn' = ma;
      if callab and callba then
        res := jsonb_build_object('kind', 'stalemate', 'caller', ma, 'accused', mb);
      elsif callab then
        if rb is not null and rb ->> 'admit' = 'true' then null;
        elsif (rb is not null and rb ->> 'admit' = 'false') or grace then res := jsonb_build_object('kind', 'stalemate', 'caller', ma, 'accused', mb);
        else return null; end if;
      elsif callba then
        if ra is not null and ra ->> 'admit' = 'true' then null;
        elsif (ra is not null and ra ->> 'admit' = 'false') or grace then res := jsonb_build_object('kind', 'stalemate', 'caller', mb, 'accused', ma);
        else return null; end if;
      end if;
    end if;
    if res is null then
      select count(distinct (r.data ->> 'outcome')::int), min((r.data ->> 'outcome')::int) into outs, o
      from rl_reports r where r.tourney_id = t.id and r.member_id = any(req);
      if outs = 1 then
        res := case when o = 6 then jsonb_build_object('kind', 'none')
          else jsonb_build_object('kind', case when full_ then 'agree' else 'grace' end, 'outcome', o) end;
      end if;
    end if;
  end if;
  if res is null then return null; end if;
  res := res || jsonb_build_object('at', public.rl_now_ms());
  update rl_tourneys set resolved = true, data = jsonb_set(data, '{res}', res), updated_at = now() where id = t.id;
  return res;
end $$;

-- move a jackpot to another lineup's card: ask, then everyone on the card says yes
create or replace function public.rl_move(p_card text, p_by text, p_action text, p_to text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare c rl_cards; k rl_cards; mv jsonb; yes jsonb; req text[];
begin
  select * into c from rl_cards where id = p_card for update;
  if not found or c.status <> 'active' then raise exception 'That jackpot is closed.'; end if;
  if not public.can_act_as(c.group_id, p_by) or not (p_by = any(c.lineup)) then raise exception 'Only the players in this lineup can do that.'; end if;
  if exists (select 1 from rl_tourneys where card_id = c.id and not resolved) then raise exception 'Wait until the current tournament is settled.'; end if;
  mv := c.data -> 'move';
  if p_action = 'ask' then
    select * into k from rl_cards where id = p_to and group_id = c.group_id;
    if not found or k.status <> 'active' or k.id = c.id then raise exception 'Pick another active jackpot.'; end if;
    if not (k.lineup && c.lineup) then raise exception 'You can only move it to a lineup with at least one of the same players.'; end if;
    mv := jsonb_build_object('to', k.id, 'by', p_by, 'at', public.rl_now_ms(), 'yes', jsonb_build_array(p_by));
  elsif p_action = 'no' then
    mv := null;
  elsif p_action = 'yes' then
    if mv is null or (mv ->> 'at')::bigint < public.rl_now_ms() - 24 * 3600000 then raise exception 'That request expired.'; end if;
    if exists (select 1 from rl_tourneys where card_id = c.id and (data ->> 'createdAt')::bigint > (mv ->> 'at')::bigint) then raise exception 'That request expired.'; end if;
    yes := mv -> 'yes';
    if not (yes ? p_by) then yes := yes || to_jsonb(p_by); end if;
    mv := jsonb_set(mv, '{yes}', yes);
  else
    raise exception 'unknown action';
  end if;
  req := public.rl_required(c);
  if mv is not null and not exists (select 1 from unnest(req) x where not ((mv -> 'yes') ? x)) then
    select * into k from rl_cards where id = mv ->> 'to' and status = 'active';
    if not found then raise exception 'That jackpot closed in the meantime.'; end if;
    update rl_cards set status = 'moved', updated_at = now(), data = (data - 'move') || jsonb_build_object(
      'status', 'moved', 'movedTo', k.id, 'movedAt', public.rl_now_ms(), 'moveBy', mv -> 'by', 'moveYes', mv -> 'yes') where id = c.id;
    return jsonb_build_object('moved', true, 'to', k.id);
  end if;
  update rl_cards set updated_at = now(), data = case when mv is null then data - 'move' else jsonb_set(data, '{move}', mv) end where id = c.id;
  return jsonb_build_object('moved', false);
end $$;

-- close a card ("End it"), or close it and open a fresh one for the same lineup ("Run it back")
create or replace function public.rl_end(p_card text, p_by text, p_again boolean, p_new text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare c rl_cards;
begin
  select * into c from rl_cards where id = p_card for update;
  if not found or c.status <> 'active' then raise exception 'That jackpot is already closed.'; end if;
  if not public.can_act_as(c.group_id, p_by) or not (p_by = any(c.lineup)) then raise exception 'Only the players in this lineup can do that.'; end if;
  if exists (select 1 from rl_tourneys where card_id = c.id and not resolved) then raise exception 'Wait until the current tournament is settled.'; end if;
  update rl_cards set status = 'archived', updated_at = now(), data = data || jsonb_build_object(
    'status', 'archived', 'endedAt', public.rl_now_ms(), 'endedBy', p_by, 'next', case when p_again then p_new end) where id = c.id;
  if p_again then
    insert into rl_cards (id, group_id, mode, size, lineup, lineup_key, data)
    values (p_new, c.group_id, c.mode, c.size, c.lineup, c.lineup_key, jsonb_build_object(
      'mode', c.mode, 'size', c.size, 'lineup', to_jsonb(c.lineup), 'randoms', c.data -> 'randoms', 'buyIn', 100,
      'createdBy', p_by, 'createdAt', public.rl_now_ms(), 'status', 'active', 'prev', c.id));
  end if;
  return jsonb_build_object('next', case when p_again then p_new end);
end $$;

do $$
declare f text;
begin
  foreach f in array array['public.rl_start(uuid, text, jsonb, text, bigint, text, text)', 'public.rl_cancel(text, text)',
    'public.rl_resolve(text)', 'public.rl_move(text, text, text, text)', 'public.rl_end(text, text, boolean, text)',
    'public.rl_closed(text)', 'public.rl_can_pick(text, text, uuid)', 'public.rl_can_report(text, text, uuid)',
    'public.rl_required(public.rl_cards)', 'public.rl_now_ms()'] loop
    execute 'revoke execute on function ' || f || ' from public, anon';
    execute 'grant execute on function ' || f || ' to authenticated';
  end loop;
end $$;

revoke all on public.rl_cards, public.rl_tourneys, public.rl_picks, public.rl_reports from anon;
grant select on public.rl_cards, public.rl_tourneys to authenticated;
grant select, insert, update, delete on public.rl_picks, public.rl_reports to authenticated;

do $$
declare t text;
begin
  foreach t in array array['rl_cards', 'rl_tourneys', 'rl_picks', 'rl_reports'] loop
    begin
      execute format('alter publication supabase_realtime add table public.%I', t);
    exception when duplicate_object then null;
    end;
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- Per-account settings, like which guides and what's-new popups someone has seen
-- ---------------------------------------------------------------------------
create table if not exists public.user_prefs (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  data jsonb not null default '{}' check (pg_column_size(data) < 8000),
  updated_at timestamptz not null default now()
);
alter table public.user_prefs enable row level security;
drop policy if exists user_prefs_own on public.user_prefs;
create policy user_prefs_own on public.user_prefs for all to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
revoke all on public.user_prefs from anon;
grant select, insert, update on public.user_prefs to authenticated;

-- ---------------------------------------------------------------------------
-- Update 2.1: global bets are pools.
-- Everyone puts coins on a side; the money on each side sets the odds; winners
-- split the losing side's coins in proportion to what they put in.
-- The database enforces the rules: the first person after the creator has to
-- take a different side, you stay on one side and can only add (min 10), and
-- betting stops at the close time or as soon as anyone votes on the result.
-- When a 1v1 goes global, both players' bets become their first stakes.
-- Safe to re-run.
-- ---------------------------------------------------------------------------
create table if not exists public.stakes (
  id text primary key check (id ~ '^[A-Za-z0-9_.:@+~-]{1,200}$'),
  group_id uuid not null references public.groups on delete cascade,
  market_id text not null,
  member_id text not null,
  side text not null,
  amount int not null check (amount >= 0 and amount <= 10000000),
  data jsonb not null check (pg_column_size(data) < 8000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists stakes_group_idx on public.stakes (group_id);
create index if not exists stakes_market_idx on public.stakes (market_id);

-- columns come from the app's JSON; the side never changes and the amount only goes up
create or replace function public.stakes_derive() returns trigger
language plpgsql as $$
declare d int; nt text; lg jsonb;
begin
  new.market_id := new.data ->> 'marketId';
  new.member_id := new.data ->> 'member';
  new.side := new.data ->> 'side';
  new.amount := coalesce((new.data ->> 'amount')::int, 0);
  if new.market_id is null or new.member_id is null or new.side is null or new.id <> new.market_id || '--' || new.member_id then
    raise exception 'bad stake';
  end if;
  nt := left(coalesce(new.data ->> 'note', ''), 80);
  if tg_op = 'INSERT' then
    if new.amount < 10 and not coalesce((new.data ->> 'seed')::boolean, false) then raise exception 'The minimum is 10 coins.'; end if;
    lg := jsonb_build_array(jsonb_build_object('a', new.amount, 'at', public.rl_now_ms(), 'note', nt));
  else
    if new.market_id <> old.market_id or new.member_id <> old.member_id or new.group_id <> old.group_id then raise exception 'not allowed'; end if;
    if new.side <> old.side then raise exception 'You can''t switch sides.'; end if;
    d := new.amount - old.amount;
    if d < 0 then raise exception 'You can''t take coins back out.'; end if;
    if d > 0 and d < 10 then raise exception 'Add at least 10 coins.'; end if;
    lg := coalesce(old.data -> 'log', '[]'::jsonb);
    if d > 0 then lg := lg || jsonb_build_array(jsonb_build_object('a', d, 'at', public.rl_now_ms(), 'note', nt)); end if;
    if jsonb_array_length(lg) > 30 then lg := (select jsonb_agg(x order by i) from (select x, i from jsonb_array_elements(lg) with ordinality e(x, i) order by i desc limit 30) s); end if;
    if old.data ? 'seed' then new.data := new.data || jsonb_build_object('seed', old.data -> 'seed'); end if;
  end if;
  new.data := new.data || jsonb_build_object('note', nt, 'log', lg, 'at', public.rl_now_ms());
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists stakes_derive on public.stakes;
create trigger stakes_derive before insert or update on public.stakes for each row execute function public.stakes_derive();

-- may this person put coins on this side right now?
create or replace function public.pool_can_stake(mid text, mem text, sd text, g uuid) returns boolean
language sql stable security definer set search_path = public as $$
  with mk as (
    select m.* from markets m
    where m.id = mid and m.group_id = g and m.scope = 'global'
      and coalesce((m.data ->> 'pool')::boolean, false)
      and not coalesce((m.data ->> 'declined')::boolean, false)
  ), cr as (
    select s.side from stakes s, mk where s.market_id = mid and s.member_id = mk.data ->> 'createdBy'
  )
  select exists (
    select 1 from mk
    where public.rl_now_ms() < coalesce((mk.data ->> 'closeAt')::bigint, 0)
      -- the first vote on the result closes betting
      and not exists (select 1 from jsonb_each(coalesce(mk.data -> 'votes', '{}'::jsonb)) v
                      where jsonb_typeof(v.value) = 'object' and coalesce(v.value ->> 'res', '') <> '')
      and (case when mk.data ->> 'type' = 'multi'
                then exists (select 1 from jsonb_array_elements(coalesce(mk.data -> 'outcomes', '[]'::jsonb)) o where o ->> 'id' = sd)
                else sd in ('y', 'n') end)
      -- one side per person
      and not exists (select 1 from stakes s where s.market_id = mid and s.member_id = mem and s.side <> sd)
      and (case when coalesce((mk.data ->> 'hosted')::boolean, false)
        -- posted without a bet: once someone has accepted the terms, anyone bets on any side
        then coalesce((mk.data ->> 'accepted')::boolean, false)
        else (
          mem = mk.data ->> 'createdBy'
          or (exists (select 1 from cr)
              and (sd <> (select side from cr)
                   -- after the first challenger, anyone can join any side
                   or exists (select 1 from stakes s where s.market_id = mid and s.side <> (select side from cr))))
        ) end)
  );
$$;

alter table public.stakes enable row level security;
drop policy if exists stakes_read on public.stakes;
create policy stakes_read on public.stakes for select to authenticated using (public.is_member(group_id));
drop policy if exists stakes_insert on public.stakes;
create policy stakes_insert on public.stakes for insert to authenticated
  with check (public.can_act_as(group_id, member_id) and not coalesce((data ->> 'seed')::boolean, false)
              and public.pool_can_stake(market_id, member_id, side, group_id));
drop policy if exists stakes_update on public.stakes;
create policy stakes_update on public.stakes for update to authenticated
  using (public.can_act_as(group_id, member_id) and public.pool_can_stake(market_id, member_id, side, group_id))
  with check (public.can_act_as(group_id, member_id) and public.pool_can_stake(market_id, member_id, side, group_id));

revoke all on public.stakes from anon, authenticated;
grant select, insert, update on public.stakes to authenticated;
revoke execute on function public.pool_can_stake(text, text, text, uuid) from public, anon;
grant execute on function public.pool_can_stake(text, text, text, uuid) to authenticated;

do $$ begin
  alter publication supabase_realtime add table public.stakes;
exception when duplicate_object then null; end $$;

-- the market rules, plus: a 1v1 can only become a pool if it's Yes/No and each player is on one side
create or replace function public.markets_derive() returns trigger
language plpgsql as $$
begin
  new.scope := case when new.data ->> 'scope' = 'global' then 'global' else 'duel' end;
  -- a private 1v1 goes global only when the other player accepts the request; a global market never goes private
  if tg_op = 'UPDATE' and old.scope <> new.scope and current_user not in ('postgres', 'service_role', 'supabase_admin') then
    if old.scope = 'global' then raise exception 'A global market can''t be made private.'; end if;
    if coalesce(old.data -> 'pending' ->> 'kind', '') <> 'scope' or not exists (
      select 1 from public.members m
      where m.group_id = old.group_id and m.id = any(old.parties) and m.id <> (old.data -> 'pending' ->> 'by')
        and ((m.user_id = auth.uid() and not m.gone) or m.test)
    ) then
      raise exception 'Both players have to agree before a 1v1 goes global.';
    end if;
    if coalesce((new.data ->> 'pool')::boolean, false) then
      if new.data ->> 'type' = 'multi' then raise exception 'Only Yes/No 1v1s can go global.'; end if;
      if exists (
        select 1 from public.trades t
        where t.market_id = new.id and t.data ->> 'status' = 'matched'
          and exists (select 1 from public.trades t2 where t2.market_id = new.id and t2.data ->> 'status' = 'matched'
                        and (t2.data ->> 'no' = t.data ->> 'yes'))
      ) then raise exception 'You each need to be on one side to go global.'; end if;
      if exists (select 1 from public.trades t where t.market_id = new.id and t.data ->> 'status' = 'matched' and coalesce(t.data ->> 'iou', '') <> '') then
        raise exception 'Bets with a real-life stake can''t go global.';
      end if;
    end if;
  end if;
  -- a new pool starts unaccepted: a pool posted without a bet needs someone else to accept it
  if tg_op = 'INSERT' and coalesce((new.data ->> 'pool')::boolean, false) and coalesce((new.data ->> 'accepted')::boolean, false)
     and current_user not in ('postgres', 'service_role', 'supabase_admin') then
    raise exception 'A new pool can''t start accepted.';
  end if;
  -- a pool keeps its options and close time, and only its creator can call it off, before anyone bets against them
  if tg_op = 'UPDATE' and coalesce((old.data ->> 'pool')::boolean, false) and current_user not in ('postgres', 'service_role', 'supabase_admin') then
    if coalesce((new.data ->> 'hosted')::boolean, false) <> coalesce((old.data ->> 'hosted')::boolean, false) then raise exception 'not allowed'; end if;
    if coalesce((old.data ->> 'accepted')::boolean, false) and not coalesce((new.data ->> 'accepted')::boolean, false) then raise exception 'not allowed'; end if;
    if coalesce((new.data ->> 'accepted')::boolean, false) and not coalesce((old.data ->> 'accepted')::boolean, false) then
      if not coalesce((old.data ->> 'hosted')::boolean, false)
         or coalesce(new.data ->> 'acceptedBy', '') = coalesce(old.data ->> 'createdBy', '')
         or not public.can_act_as(old.group_id, new.data ->> 'acceptedBy')
         or coalesce((old.data ->> 'declined')::boolean, false) then
        raise exception 'Someone other than the person who posted it has to accept.';
      end if;
    end if;
    if not coalesce((new.data ->> 'pool')::boolean, false) or new.scope <> 'global' then raise exception 'A global bet stays global.'; end if;
    if coalesce(new.data ->> 'type', '') <> coalesce(old.data ->> 'type', '') or coalesce(new.data -> 'outcomes', '[]'::jsonb) <> coalesce(old.data -> 'outcomes', '[]'::jsonb) then
      raise exception 'The options can''t change once coins are in.';
    end if;
    if old.data ? 'closeAt' and coalesce(new.data ->> 'closeAt', '') <> coalesce(old.data ->> 'closeAt', '') then raise exception 'The close time can''t change.'; end if;
    if coalesce((old.data ->> 'declined')::boolean, false) and not coalesce((new.data ->> 'declined')::boolean, false) then raise exception 'A called-off bet stays called off.'; end if;
    if coalesce((new.data ->> 'declined')::boolean, false) and not coalesce((old.data ->> 'declined')::boolean, false) and (
      not public.can_act_as(old.group_id, old.data ->> 'createdBy')
      or (coalesce((old.data ->> 'hosted')::boolean, false) and coalesce((old.data ->> 'accepted')::boolean, false))
      or exists (select 1 from public.stakes s where s.market_id = old.id and s.side is distinct from
                 (select c.side from public.stakes c where c.market_id = old.id and c.member_id = old.data ->> 'createdBy'))
    ) then
      raise exception 'Only the person who posted it can call it off, before anyone bets against them.';
    end if;
  end if;
  new.parties := coalesce(array(
    select x from jsonb_array_elements_text(coalesce(new.data -> 'parties', '[]'::jsonb)) x where x is not null and x <> 'null'
  ), '{}');
  new.is_open_challenge := coalesce((new.data ->> 'accepted')::boolean, false) = false
    and coalesce((new.data ->> 'declined')::boolean, false) = false
    and coalesce(new.data -> 'parties' ->> 1, '') = '';
  new.updated_at := now();
  return new;
end $$;

-- when a 1v1 becomes a pool, each player's bets become their stake, and unanswered offers are cancelled
create or replace function public.pool_seed_from_duel() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if old.scope = 'duel' and new.scope = 'global' and coalesce((new.data ->> 'pool')::boolean, false) then
    insert into stakes (id, group_id, data)
    select new.id || '--' || x.member, new.group_id,
           jsonb_build_object('marketId', new.id, 'member', x.member, 'side', x.side, 'amount', x.amt, 'seed', true, 'note', '')
    from (
      select member, side, sum(amt)::int as amt from (
        select t.data ->> 'yes' as member, 'y' as side, (t.data ->> 'price')::int * (t.data ->> 'qty')::int as amt
        from trades t where t.market_id = new.id and t.data ->> 'status' = 'matched'
        union all
        select t.data ->> 'no', 'n', (100 - (t.data ->> 'price')::int) * (t.data ->> 'qty')::int
        from trades t where t.market_id = new.id and t.data ->> 'status' = 'matched'
      ) z where member is not null and amt > 0 group by member, side
    ) x
    on conflict (id) do nothing;
    update trades set data = jsonb_set(data, '{status}', '"cancelled"') where market_id = new.id and data ->> 'status' = 'offered';
  end if;
  return null;
end $$;
drop trigger if exists pool_seed_from_duel on public.markets;
create trigger pool_seed_from_duel after update on public.markets for each row execute function public.pool_seed_from_duel();

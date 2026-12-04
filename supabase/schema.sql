-- Side Bets: database schema, security rules and server functions.
-- Run once in the Supabase SQL editor. Safe to re-run: it creates what's missing.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- Groups and members
-- ---------------------------------------------------------------------------
create table if not exists public.groups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 40),
  max_members int not null default 50 check (max_members between 2 and 50),
  created_by uuid references auth.users on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.members (
  id text primary key default ('m_' || replace(gen_random_uuid()::text, '-', '')),
  group_id uuid not null references public.groups on delete cascade,
  user_id uuid references auth.users on delete set null,
  name text not null check (char_length(name) between 1 and 24),
  color text not null default '#3d6bff' check (color ~ '^#[0-9a-fA-F]{6}$'),
  avatar_url text check (avatar_url is null or char_length(avatar_url) < 500),
  role text not null default 'member' check (role in ('admin', 'member')),
  test boolean not null default false,
  gone boolean not null default false,
  joined_at bigint not null default (extract(epoch from now()) * 1000)::bigint,
  created_at timestamptz not null default now(),
  unique (group_id, user_id)
);
create index if not exists members_group_idx on public.members (group_id);
create index if not exists members_user_idx on public.members (user_id);

create table if not exists public.invites (
  token text primary key default encode(gen_random_bytes(18), 'hex'),
  group_id uuid not null references public.groups on delete cascade,
  created_by text references public.members on delete set null,
  claim_member text references public.members on delete cascade,
  reclaim boolean not null default false,
  max_uses int not null default 1 check (max_uses between 1 and 50),
  uses int not null default 0,
  revoked boolean not null default false,
  expires_at timestamptz not null default (now() + interval '7 days'),
  created_at timestamptz not null default now()
);
create index if not exists invites_group_idx on public.invites (group_id);

-- ---------------------------------------------------------------------------
-- Game documents. Each row keeps the app's JSON document in "data"; a trigger
-- copies the fields the security rules need into real columns.
-- ---------------------------------------------------------------------------
create table if not exists public.markets (
  id text primary key check (id ~ '^[A-Za-z0-9_.:@+~-]{1,80}$'),
  group_id uuid not null references public.groups on delete cascade,
  scope text not null default 'duel' check (scope in ('duel', 'global')),
  parties text[] not null default '{}',
  is_open_challenge boolean not null default false,
  comment_count int not null default 0,
  data jsonb not null check (pg_column_size(data) < 200000),
  updated_at timestamptz not null default now()
);
create index if not exists markets_group_idx on public.markets (group_id);

do $$
declare t text;
begin
  foreach t in array array['trades', 'comments', 'ious', 'seals', 'reveals', 'loans'] loop
    execute format($f$
      create table if not exists public.%I (
        id text primary key check (id ~ '^[A-Za-z0-9_.:@+~-]{1,120}$'),
        group_id uuid not null references public.groups on delete cascade,
        market_id text,
        data jsonb not null check (pg_column_size(data) < 60000),
        created_at timestamptz not null default now(),
        updated_at timestamptz not null default now()
      )$f$, t);
    execute format('create index if not exists %I on public.%I (group_id)', t || '_group_idx', t);
    execute format('create index if not exists %I on public.%I (market_id)', t || '_market_idx', t);
  end loop;
end $$;

-- private secret forecasts: only the person who sealed one can read it
create table if not exists public.forecasts (
  id text primary key,
  group_id uuid not null references public.groups on delete cascade,
  member_id text not null references public.members on delete cascade,
  user_id uuid default auth.uid() references auth.users on delete cascade,
  market_id text not null,
  data jsonb not null check (pg_column_size(data) < 20000),
  updated_at timestamptz not null default now()
);
create index if not exists forecasts_user_idx on public.forecasts (user_id);

-- ---------------------------------------------------------------------------
-- Helpers used by the security rules (security definer so they can look at
-- members without recursing through members' own rules)
-- ---------------------------------------------------------------------------
create or replace function public.is_member(g uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from members where group_id = g and user_id = auth.uid() and not gone);
$$;

create or replace function public.is_admin(g uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from members where group_id = g and user_id = auth.uid() and role = 'admin' and not gone);
$$;

-- may the signed-in person act as this member? (themselves, or a test player in their group)
create or replace function public.can_act_as(g uuid, mid text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from members m
    where m.id = mid and m.group_id = g
      and ((m.user_id = auth.uid() and not m.gone) or (m.test and public.is_member(g)))
  );
$$;

create or replace function public.can_see_market(mid text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from markets k
    where k.id = mid and public.is_member(k.group_id) and (
      k.scope = 'global'
      or k.is_open_challenge
      or exists (
        select 1 from members m
        where m.group_id = k.group_id and m.id = any(k.parties)
          and ((m.user_id = auth.uid() and not m.gone) or m.test)
      )
    )
  );
$$;

-- deep JSON merge with Firestore-style "update" semantics: objects merge, everything else replaces
create or replace function public.jsonb_merge_deep(a jsonb, b jsonb) returns jsonb
language sql immutable as $$
  select case
    when jsonb_typeof(a) = 'object' and jsonb_typeof(b) = 'object' then (
      select coalesce(jsonb_object_agg(k, case
        when a ? k and b ? k then public.jsonb_merge_deep(a -> k, b -> k)
        when b ? k then b -> k
        else a -> k end), '{}'::jsonb)
      from (select jsonb_object_keys(a) as k union select jsonb_object_keys(b)) keys
    )
    else b
  end;
$$;

-- keep derived columns in step with the JSON document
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
drop trigger if exists markets_derive on public.markets;
create trigger markets_derive before insert or update on public.markets
  for each row execute function public.markets_derive();

create or replace function public.docs_derive() returns trigger
language plpgsql as $$
begin
  new.market_id := coalesce(new.data ->> 'marketId', new.market_id);
  new.updated_at := now();
  return new;
end $$;
do $$
declare t text;
begin
  foreach t in array array['trades', 'comments', 'ious', 'seals', 'reveals', 'loans'] loop
    execute format('drop trigger if exists docs_derive on public.%I', t);
    execute format('create trigger docs_derive before insert or update on public.%I for each row execute function public.docs_derive()', t);
  end loop;
end $$;

-- comment counts for market cards, kept by the database
create or replace function public.comment_count_bump() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    update markets set comment_count = comment_count + 1 where id = new.market_id;
  elsif tg_op = 'DELETE' then
    update markets set comment_count = greatest(0, comment_count - 1) where id = old.market_id;
  end if;
  return null;
end $$;
drop trigger if exists comment_count_bump on public.comments;
create trigger comment_count_bump after insert or delete on public.comments
  for each row execute function public.comment_count_bump();

-- members can change their own name, colour and photo; only admins change roles
-- runs as the caller, so "current_user" tells a signed-in person apart from the server's own functions
create or replace function public.members_guard() returns trigger
language plpgsql security invoker set search_path = public as $$
begin
  if new.group_id <> old.group_id or new.id <> old.id then
    raise exception 'not allowed';
  end if;
  if (new.user_id is distinct from old.user_id or new.test <> old.test or new.gone <> old.gone)
     and current_user not in ('postgres', 'service_role', 'supabase_admin') then
    raise exception 'not allowed';
  end if;
  if new.role <> old.role and not public.is_admin(old.group_id)
     and current_user not in ('postgres', 'service_role', 'supabase_admin') then
    raise exception 'only an admin can change roles';
  end if;
  if new.role <> old.role and old.role = 'admin'
     and (select count(*) from members where group_id = old.group_id and role = 'admin' and not gone) <= 1 then
    raise exception 'a group needs at least one admin';
  end if;
  return new;
end $$;
drop trigger if exists members_guard on public.members;
create trigger members_guard before update on public.members
  for each row execute function public.members_guard();

create or replace function public.members_delete_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if old.role = 'admin'
     and (select count(*) from members where group_id = old.group_id and role = 'admin' and not gone) <= 1
     and (select count(*) from members where group_id = old.group_id and not test and not gone and user_id is not null) > 1
     and exists (select 1 from groups where id = old.group_id) then
    raise exception 'make someone else an admin before leaving';
  end if;
  return old;
end $$;
drop trigger if exists members_delete_guard on public.members;
create trigger members_delete_guard before delete on public.members
  for each row execute function public.members_delete_guard();

-- ---------------------------------------------------------------------------
-- Row level security
-- ---------------------------------------------------------------------------
alter table public.groups enable row level security;
alter table public.members enable row level security;
alter table public.invites enable row level security;
alter table public.markets enable row level security;
alter table public.trades enable row level security;
alter table public.comments enable row level security;
alter table public.ious enable row level security;
alter table public.seals enable row level security;
alter table public.reveals enable row level security;
alter table public.loans enable row level security;
alter table public.forecasts enable row level security;

drop policy if exists groups_read on public.groups;
create policy groups_read on public.groups for select to authenticated using (public.is_member(id));
drop policy if exists groups_admin_update on public.groups;
create policy groups_admin_update on public.groups for update to authenticated using (public.is_admin(id)) with check (public.is_admin(id));
drop policy if exists groups_admin_delete on public.groups;
create policy groups_admin_delete on public.groups for delete to authenticated using (public.is_admin(id));

drop policy if exists members_read on public.members;
create policy members_read on public.members for select to authenticated using (public.is_member(group_id));
drop policy if exists members_update on public.members;
create policy members_update on public.members for update to authenticated
  using ((user_id = auth.uid() and not gone) or public.is_admin(group_id) or (test and public.is_member(group_id)))
  with check ((user_id = auth.uid() and not gone) or public.is_admin(group_id) or (test and public.is_member(group_id)));
drop policy if exists members_admin_delete on public.members;

drop policy if exists invites_admin on public.invites;
create policy invites_admin on public.invites for all to authenticated
  using (public.is_admin(group_id)) with check (public.is_admin(group_id));

-- a market's own columns decide who sees it (no lookup of the row itself, so inserts and upserts work)
create or replace function public.party_ok(g uuid, ps text[]) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from members m
    where m.group_id = g and m.id = any(ps)
      and ((m.user_id = auth.uid() and not m.gone) or m.test)
  );
$$;
grant execute on function public.party_ok(uuid, text[]) to authenticated;
drop policy if exists markets_read on public.markets;
create policy markets_read on public.markets for select to authenticated
  using (public.is_member(group_id) and (scope = 'global' or is_open_challenge or public.party_ok(group_id, parties)));
drop policy if exists markets_insert on public.markets;
create policy markets_insert on public.markets for insert to authenticated
  with check (public.is_member(group_id) and public.can_act_as(group_id, data ->> 'createdBy'));
drop policy if exists markets_update on public.markets;
create policy markets_update on public.markets for update to authenticated
  using (public.is_member(group_id) and (scope = 'global' or is_open_challenge or public.party_ok(group_id, parties)))
  with check (public.is_member(group_id));

do $$
declare t text;
begin
  foreach t in array array['trades', 'comments', 'ious', 'seals', 'reveals', 'loans'] loop
    execute format('drop policy if exists %I on public.%I', t || '_read', t);
    execute format($f$create policy %I on public.%I for select to authenticated
      using (public.is_member(group_id) and (market_id is null or public.can_see_market(market_id)))$f$, t || '_read', t);
    execute format('drop policy if exists %I on public.%I', t || '_insert', t);
    execute format($f$create policy %I on public.%I for insert to authenticated
      with check (public.is_member(group_id) and (market_id is null or public.can_see_market(market_id)))$f$, t || '_insert', t);
    execute format('drop policy if exists %I on public.%I', t || '_update', t);
    execute format($f$create policy %I on public.%I for update to authenticated
      using (public.is_member(group_id) and (market_id is null or public.can_see_market(market_id)))
      with check (public.is_member(group_id))$f$, t || '_update', t);
  end loop;
end $$;
drop policy if exists comments_delete on public.comments;
create policy comments_delete on public.comments for delete to authenticated
  using (public.can_act_as(group_id, data ->> 'by'));
drop policy if exists ious_delete on public.ious;
create policy ious_delete on public.ious for delete to authenticated using (public.is_member(group_id));

drop policy if exists forecasts_own on public.forecasts;
create policy forecasts_own on public.forecasts for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid() and public.can_act_as(group_id, member_id));

-- ---------------------------------------------------------------------------
-- Server functions the app calls
-- ---------------------------------------------------------------------------

-- atomic partial update of a document (so two people editing different fields never clobber each other)
create or replace function public.merge_doc(p_table text, p_id text, p_patch jsonb) returns void
language plpgsql security invoker set search_path = public as $$
declare n int;
begin
  if p_table not in ('markets', 'trades', 'comments', 'ious', 'seals', 'reveals', 'loans') then
    raise exception 'unknown table';
  end if;
  execute format('update public.%I set data = public.jsonb_merge_deep(data, $1) where id = $2', p_table)
    using p_patch, p_id;
  get diagnostics n = row_count;
  if n = 0 then raise exception 'not found or not allowed'; end if;
end $$;

-- start a new group; the creator becomes its admin
create or replace function public.create_group(p_name text, p_member_name text, p_color text) returns uuid
language plpgsql security definer set search_path = public as $$
declare g uuid;
begin
  if auth.uid() is null then raise exception 'sign in first'; end if;
  if (select count(*) from members where user_id = auth.uid() and not gone) >= 10 then raise exception 'you can be in at most 10 groups'; end if;
  insert into groups (name, created_by) values (left(trim(p_name), 40), auth.uid()) returning id into g;
  insert into members (group_id, user_id, name, color, role) values (g, auth.uid(), left(trim(p_member_name), 24), p_color, 'admin');
  return g;
end $$;

-- what an invite link shows before you join (works signed out)
create or replace function public.invite_info(p_token text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare i invites; g groups; n int; inviter members; claim members;
begin
  select * into i from invites where token = p_token;
  if not found or i.revoked or i.expires_at < now() or i.uses >= i.max_uses then
    return jsonb_build_object('ok', false);
  end if;
  select * into g from groups where id = i.group_id;
  select count(*) into n from members where group_id = i.group_id and not test and not gone;
  select * into inviter from members where id = i.created_by;
  select * into claim from members where id = i.claim_member and group_id = i.group_id;
  return jsonb_build_object('ok', true, 'group', g.name, 'members', n, 'max', g.max_members,
    'inviter', case when inviter.id is null then null else jsonb_build_object('name', inviter.name, 'color', inviter.color, 'avatar', inviter.avatar_url) end,
    'claim', case when claim.id is null then null else jsonb_build_object('name', claim.name, 'color', claim.color, 'avatar', claim.avatar_url) end,
    'reclaim', i.reclaim,
    'full', n >= g.max_members and claim.id is null);
end $$;
grant execute on function public.invite_info(text) to anon, authenticated;

-- join a group with an invite, or claim a seat that already has history
create or replace function public.accept_invite(p_token text, p_name text, p_color text) returns uuid
language plpgsql security definer set search_path = public as $$
declare i invites; g groups; n int; mid text; mine members;
begin
  if auth.uid() is null then raise exception 'sign in first'; end if;
  select * into i from invites where token = p_token for update;
  if not found or i.revoked or i.expires_at < now() or i.uses >= i.max_uses then
    raise exception 'This invite has expired or already been used. Ask for a new link.';
  end if;
  select * into g from groups where id = i.group_id for update;
  select * into mine from members where group_id = i.group_id and user_id = auth.uid();
  if mine.id is not null and not mine.gone then
    return i.group_id;
  end if;
  if (select count(*) from members where user_id = auth.uid() and not gone) >= 10 then
    raise exception 'You can be in at most 10 groups.';
  end if;
  if i.claim_member is not null then
    if mine.id is not null then delete from members where id = mine.id and not exists (select 1 from markets where group_id = i.group_id and (data->>'createdBy' = mine.id or mine.id = any(parties))); end if;
    update members set user_id = auth.uid(), gone = false
      where id = i.claim_member and group_id = i.group_id and not test and (user_id is null or i.reclaim)
      returning id into mid;
    if mid is null then raise exception 'That seat has already been claimed.'; end if;
    update forecasts set user_id = auth.uid() where member_id = mid;
  elsif mine.id is not null then
    update members set gone = false where id = mine.id;
  else
    select count(*) into n from members where group_id = i.group_id and not test and not gone;
    if n >= g.max_members then raise exception 'This group is full (% people).', g.max_members; end if;
    insert into members (group_id, user_id, name, color)
      values (i.group_id, auth.uid(), left(trim(coalesce(nullif(trim(p_name), ''), 'New player')), 24),
              case when p_color ~ '^#[0-9a-fA-F]{6}$' then p_color else '#3d6bff' end);
  end if;
  update invites set uses = uses + 1 where token = p_token;
  return i.group_id;
end $$;

-- leave a group, or (admins) remove someone. Their past bets stay on the record.
create or replace function public.remove_member(p_member text) returns void
language plpgsql security definer set search_path = public as $$
declare m members; history boolean;
begin
  select * into m from members where id = p_member for update;
  if not found then raise exception 'not found'; end if;
  if not (public.is_admin(m.group_id) or (m.user_id = auth.uid() and not m.gone) or (m.test and public.is_admin(m.group_id))) then
    raise exception 'not allowed';
  end if;
  if m.role = 'admin'
     and (select count(*) from members where group_id = m.group_id and role = 'admin' and not gone) <= 1
     and exists (select 1 from members where group_id = m.group_id and id <> m.id and not test and not gone and user_id is not null) then
    raise exception 'Make someone else an admin first.';
  end if;
  history := exists (select 1 from markets where group_id = m.group_id and (data->>'createdBy' = m.id or m.id = any(parties)))
    or exists (select 1 from trades where group_id = m.group_id and (data->>'yes' = m.id or data->>'no' = m.id or data->>'by' = m.id))
    or exists (select 1 from comments where group_id = m.group_id and data->>'by' = m.id)
    or exists (select 1 from loans where group_id = m.group_id and data->>'uid' = m.id);
  if history then
    update members set gone = true, role = 'member' where id = m.id;
  else
    delete from members where id = m.id;
  end if;
  delete from invites where claim_member = m.id;
  if not exists (select 1 from members where group_id = m.group_id and not test and not gone and user_id is not null) then
    delete from groups where id = m.group_id;
  end if;
end $$;

-- admins add a test player (never counts toward the 50)
create or replace function public.add_test_player(p_group uuid, p_name text, p_color text) returns text
language plpgsql security definer set search_path = public as $$
declare mid text;
begin
  if not public.is_admin(p_group) then raise exception 'only an admin can add test players'; end if;
  if (select count(*) from members where group_id = p_group and test) >= 5 then raise exception 'at most 5 test players'; end if;
  insert into members (group_id, name, color, test) values (p_group, left(trim(p_name), 24), p_color, true) returning id into mid;
  return mid;
end $$;

-- delete your own account; your past bets stay, under your old name
create or replace function public.delete_my_account() returns void
language plpgsql security definer set search_path = public, auth as $$
begin
  if auth.uid() is null then raise exception 'sign in first'; end if;
  if exists (
    select 1 from members m where m.user_id = auth.uid() and m.role = 'admin'
      and not m.gone
      and (select count(*) from members x where x.group_id = m.group_id and x.role = 'admin' and not x.gone) = 1
      and (select count(*) from members x where x.group_id = m.group_id and not x.test and not x.gone and x.user_id is not null) > 1
  ) then
    raise exception 'make someone else an admin of your group first';
  end if;
  delete from auth.users where id = auth.uid();
end $$;

-- tiny public call used by the keep-alive job so the free project never goes to sleep
create or replace function public.ping() returns text language sql stable as $$ select 'pong' $$;
grant execute on function public.ping() to anon;

do $$
declare f text;
begin
  foreach f in array array['public.merge_doc(text, text, jsonb)', 'public.create_group(text, text, text)', 'public.accept_invite(text, text, text)', 'public.remove_member(text)',
    'public.add_test_player(uuid, text, text)', 'public.delete_my_account()'] loop
    execute 'revoke execute on function ' || f || ' from public, anon';
    execute 'grant execute on function ' || f || ' to authenticated';
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- Who may call what. Signed-out visitors get nothing but the invite preview;
-- signed-in people get table access, filtered row by row by the rules above.
-- ---------------------------------------------------------------------------
revoke all on public.groups, public.members, public.invites, public.markets, public.trades, public.comments,
  public.ious, public.seals, public.reveals, public.loans, public.forecasts from anon;
grant select, insert, update, delete on public.groups, public.members, public.invites, public.markets, public.trades,
  public.comments, public.ious, public.seals, public.reveals, public.loans, public.forecasts to authenticated;
grant execute on function public.is_member(uuid), public.is_admin(uuid), public.can_act_as(uuid, text),
  public.can_see_market(text), public.jsonb_merge_deep(jsonb, jsonb) to authenticated;

-- ---------------------------------------------------------------------------
-- Realtime: push changes to everyone who is allowed to see them
-- ---------------------------------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array['groups', 'members', 'markets', 'trades', 'comments', 'ious', 'seals', 'reveals', 'loans', 'forecasts'] loop
    begin
      execute format('alter publication supabase_realtime add table public.%I', t);
    exception when duplicate_object then null;
    end;
  end loop;
end $$;

-- ---------------------------------------------------------------------------
-- Photo storage: profile pictures (public) and IOU proof photos (group only)
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', true, 2097152, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = true, file_size_limit = 2097152, allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'];
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('proofs', 'proofs', false, 5242880, array['image/jpeg', 'image/png', 'image/webp', 'image/gif'])
on conflict (id) do update set public = false, file_size_limit = 5242880;

drop policy if exists avatars_write on storage.objects;
create policy avatars_write on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists avatars_update on storage.objects;
create policy avatars_update on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists avatars_delete on storage.objects;
create policy avatars_delete on storage.objects for delete to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
drop policy if exists avatars_read on storage.objects;
create policy avatars_read on storage.objects for select to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create or replace function public.proof_ok(b text, n text) returns boolean
language sql stable security definer set search_path = public as $$
  select case when b = 'proofs' and (storage.foldername(n))[1] ~ '^[0-9a-f-]{36}$'
    then public.is_member(((storage.foldername(n))[1])::uuid) else false end;
$$;
grant execute on function public.proof_ok(text, text) to authenticated;
drop policy if exists proofs_read on storage.objects;
create policy proofs_read on storage.objects for select to authenticated using (public.proof_ok(bucket_id, name));
drop policy if exists proofs_write on storage.objects;
create policy proofs_write on storage.objects for insert to authenticated with check (public.proof_ok(bucket_id, name));

-- iREC database. Paste this whole file into Supabase > SQL Editor and press Run, once.
-- Every table is locked by default. The policies below decide who can read what:
--   your things are visible to you and to accepted friends, and to nobody else.

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text not null unique check (username ~ '^[a-z0-9_]{3,20}$'),
  name text not null check (char_length(btrim(name)) between 1 and 30),
  created_at timestamptz not null default now()
);

create table public.friendships (
  requester uuid not null references public.profiles(id) on delete cascade,
  addressee uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'accepted')),
  created_at timestamptz not null default now(),
  primary key (requester, addressee),
  check (requester <> addressee)
);
create unique index friendships_pair on public.friendships (least(requester, addressee), greatest(requester, addressee));
create index friendships_addressee on public.friendships (addressee);

-- A saved copy of a title's name, year and poster, checked so it can't hold anything else.
create function public.valid_title(p_id text, p jsonb) returns boolean
language sql immutable set search_path = '' as $$
  select coalesce(
    p_id ~ '^(movie|tv):[0-9]{1,10}$'
    and jsonb_typeof(p) = 'object'
    and p->>'id' = p_id
    and char_length(p->>'name') between 1 and 200
    and char_length(p::text) < 700
    and (p->>'poster' is null or p->>'poster' ~ '^/[A-Za-z0-9._-]+$'), false)
$$;

create table public.watched (
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  title_id text not null,
  title jsonb not null,
  rating smallint check (rating between 1 and 5),   -- empty means watched, not rated
  created_at timestamptz not null default now(),
  primary key (user_id, title_id),
  check (public.valid_title(title_id, title))
);

create table public.want (
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  title_id text not null,
  title jsonb not null,
  created_at timestamptz not null default now(),
  primary key (user_id, title_id),
  check (public.valid_title(title_id, title))
);

create table public.lists (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 60),
  created_at timestamptz not null default now()
);
create index lists_owner on public.lists (owner);

create table public.list_items (
  list_id uuid not null references public.lists(id) on delete cascade,
  title_id text not null,
  title jsonb not null,
  created_at timestamptz not null default now(),
  primary key (list_id, title_id),
  check (public.valid_title(title_id, title))
);

create table public.suggestions (
  id uuid primary key default gen_random_uuid(),
  from_user uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  to_user uuid not null references public.profiles(id) on delete cascade,
  title_id text not null,
  title jsonb not null,
  note text not null default '' check (char_length(note) <= 280),
  private boolean not null default false,
  created_at timestamptz not null default now(),
  unique (from_user, to_user, title_id),
  check (from_user <> to_user),
  check (public.valid_title(title_id, title))
);
create index suggestions_to on public.suggestions (to_user);

-- Kept apart from suggestions so the sender can never see that you said no.
create table public.dismissals (
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  suggestion_id uuid not null references public.suggestions(id) on delete cascade,
  primary key (user_id, suggestion_id)
);

create table public.invites (
  code text primary key default replace(gen_random_uuid()::text, '-', ''),
  inviter uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  title_id text,
  title jsonb,
  note text not null default '' check (char_length(note) <= 280),
  uses int not null default 0,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '14 days',
  check ((title_id is null and title is null) or public.valid_title(title_id, title))
);

-- ---------- who is connected to whom ----------
create function public.is_friend(p_other uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.friendships f where f.status = 'accepted'
    and ((f.requester = auth.uid() and f.addressee = p_other) or (f.addressee = auth.uid() and f.requester = p_other)))
$$;

create function public.is_connected(p_other uuid) returns boolean   -- friend, or a request is waiting
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.friendships f
    where (f.requester = auth.uid() and f.addressee = p_other) or (f.addressee = auth.uid() and f.requester = p_other))
$$;

-- ---------- actions that need checks ----------
create function public.send_friend_request(p_username text) returns text
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); other uuid; f public.friendships;
begin
  if me is null then raise exception 'Please sign in first.'; end if;
  select id into other from public.profiles where username = lower(btrim(p_username, ' @'));
  if other is null then raise exception 'No one on iREC has that username.'; end if;
  if other = me then raise exception 'That’s your own username.'; end if;
  select * into f from public.friendships
    where (requester = me and addressee = other) or (requester = other and addressee = me);
  if f.requester is null then
    insert into public.friendships (requester, addressee) values (me, other) on conflict do nothing;
    return 'sent';
  elsif f.status = 'accepted' then return 'already';
  elsif f.addressee = me then
    update public.friendships set status = 'accepted' where requester = other and addressee = me;
    return 'accepted';
  end if;
  return 'sent';
end $$;

create function public.accept_friend(p_requester uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.friendships set status = 'accepted'
    where requester = p_requester and addressee = auth.uid() and status = 'pending';
  if not found then raise exception 'That request isn’t there anymore.'; end if;
end $$;

create function public.remove_friend(p_other uuid) returns void   -- also declines or cancels a request
language sql security definer set search_path = '' as $$
  delete from public.friendships
    where (requester = auth.uid() and addressee = p_other) or (addressee = auth.uid() and requester = p_other)
$$;

-- What someone sees from an invite link before signing up: only this, only with the code.
create function public.peek_invite(p_code text) returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('name', p.name, 'title', i.title, 'note', i.note, 'rating',
      (select w.rating from public.watched w where w.user_id = i.inviter and w.title_id = i.title_id))
  from public.invites i join public.profiles p on p.id = i.inviter
  where i.code = p_code and i.expires_at > now() and i.uses < 25
$$;

create function public.accept_invite(p_code text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); i public.invites; was_friend boolean;
begin
  if me is null then raise exception 'Please sign in first.'; end if;
  select * into i from public.invites where code = p_code for update;
  if i.code is null or i.expires_at <= now() or i.uses >= 25 then
    raise exception 'This invite link has expired. Ask your friend for a new one.';
  end if;
  if i.inviter = me then raise exception 'That’s your own invite link.'; end if;
  was_friend := public.is_friend(i.inviter);
  if not was_friend then
    update public.friendships set status = 'accepted'
      where (requester = me and addressee = i.inviter) or (requester = i.inviter and addressee = me);
    if not found then
      insert into public.friendships (requester, addressee, status) values (i.inviter, me, 'accepted');
    end if;
    update public.invites set uses = uses + 1 where code = p_code;
  end if;
  if i.title_id is not null then
    insert into public.suggestions (from_user, to_user, title_id, title, note)
      values (i.inviter, me, i.title_id, i.title, i.note) on conflict do nothing;
  end if;
  return i.inviter;
end $$;

create function public.delete_my_account() returns void
language sql security definer set search_path = '' as $$
  delete from auth.users where id = auth.uid()
$$;

-- ---------- locks ----------
alter table public.profiles    enable row level security;
alter table public.friendships enable row level security;
alter table public.watched     enable row level security;
alter table public.want        enable row level security;
alter table public.lists       enable row level security;
alter table public.list_items  enable row level security;
alter table public.suggestions enable row level security;
alter table public.dismissals  enable row level security;
alter table public.invites     enable row level security;

create policy "see yourself and people you’re connected to" on public.profiles for select to authenticated
  using (id = (select auth.uid()) or public.is_connected(id));
create policy "create your own profile" on public.profiles for insert to authenticated with check (id = (select auth.uid()));
create policy "edit your own profile" on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- Friendships can only be changed through the functions above.
create policy "see your own friendships" on public.friendships for select to authenticated
  using ((select auth.uid()) in (requester, addressee));

create policy "see yours and friends’" on public.watched for select to authenticated
  using (user_id = (select auth.uid()) or public.is_friend(user_id));
create policy "add yours" on public.watched for insert to authenticated with check (user_id = (select auth.uid()));
create policy "change yours" on public.watched for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "remove yours" on public.watched for delete to authenticated using (user_id = (select auth.uid()));

create policy "see yours and friends’" on public.want for select to authenticated
  using (user_id = (select auth.uid()) or public.is_friend(user_id));
create policy "add yours" on public.want for insert to authenticated with check (user_id = (select auth.uid()));
create policy "remove yours" on public.want for delete to authenticated using (user_id = (select auth.uid()));

create policy "see yours and friends’" on public.lists for select to authenticated
  using (owner = (select auth.uid()) or public.is_friend(owner));
create policy "add yours" on public.lists for insert to authenticated with check (owner = (select auth.uid()));
create policy "rename yours" on public.lists for update to authenticated
  using (owner = (select auth.uid())) with check (owner = (select auth.uid()));
create policy "remove yours" on public.lists for delete to authenticated using (owner = (select auth.uid()));

create policy "see items in lists you can see" on public.list_items for select to authenticated
  using (exists (select 1 from public.lists l where l.id = list_id));
create policy "add to your lists" on public.list_items for insert to authenticated
  with check (exists (select 1 from public.lists l where l.id = list_id and l.owner = (select auth.uid())));
create policy "remove from your lists" on public.list_items for delete to authenticated
  using (exists (select 1 from public.lists l where l.id = list_id and l.owner = (select auth.uid())));

create policy "yours, sent to you, or a friend’s that isn’t private" on public.suggestions for select to authenticated
  using ((select auth.uid()) in (from_user, to_user) or (not private and public.is_friend(from_user)));
create policy "suggest to your friends" on public.suggestions for insert to authenticated
  with check (from_user = (select auth.uid()) and public.is_friend(to_user));
create policy "take back yours" on public.suggestions for delete to authenticated using (from_user = (select auth.uid()));

create policy "only you see what you dismissed" on public.dismissals for select to authenticated using (user_id = (select auth.uid()));
create policy "dismiss what was sent to you" on public.dismissals for insert to authenticated
  with check (user_id = (select auth.uid()) and exists (select 1 from public.suggestions s where s.id = suggestion_id and s.to_user = (select auth.uid())));
create policy "bring it back" on public.dismissals for delete to authenticated using (user_id = (select auth.uid()));

create policy "see your own invites" on public.invites for select to authenticated using (inviter = (select auth.uid()));
create policy "make your own invites" on public.invites for insert to authenticated with check (inviter = (select auth.uid()));
create policy "cancel your own invites" on public.invites for delete to authenticated using (inviter = (select auth.uid()));

-- Start from nothing, then allow only what the app uses.
revoke all on public.profiles, public.friendships, public.watched, public.want, public.lists, public.list_items,
  public.suggestions, public.dismissals, public.invites from anon, authenticated;
grant select on public.friendships to authenticated;
grant select, insert on public.profiles to authenticated;
grant update (name) on public.profiles to authenticated;
grant select, insert, update, delete on public.watched to authenticated;
grant select, insert, delete on public.want, public.list_items, public.suggestions, public.dismissals to authenticated;
grant select, insert, delete on public.lists to authenticated;
grant update (name) on public.lists to authenticated;
grant select, delete on public.invites to authenticated;
grant insert (title_id, title, note) on public.invites to authenticated;   -- not uses or expires_at

revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function public.valid_title(text, jsonb), public.is_friend(uuid), public.is_connected(uuid),
  public.send_friend_request(text), public.accept_friend(uuid), public.remove_friend(uuid),
  public.accept_invite(text), public.delete_my_account() to authenticated;
grant execute on function public.peek_invite(text) to anon, authenticated;

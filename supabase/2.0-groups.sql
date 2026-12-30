-- iREC 2.0: watch groups. Paste this whole file into Supabase > SQL Editor and press Run, once.
-- It only adds things. Accounts, ratings, lists and suggestions stay exactly as they are.
-- If it says something "already exists", it was run before and nothing was changed.
begin;

create function public.valid_show(p text) returns boolean language sql immutable set search_path = '' as $$
  select coalesce(p in ('all', 'shared', 'Action', 'Anime', 'Comedy', 'Crime', 'Documentary', 'Drama', 'Family', 'Fantasy', 'Horror', 'Romance', 'Sci-Fi', 'Thriller'), false)
$$;

create table public.groups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 40),
  owner uuid not null references public.profiles(id) on delete cascade,
  show text not null default 'all' check (public.valid_show(show)),   -- everything, one genre, or only what's shared
  pick uuid,
  turn uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);
create index groups_owner on public.groups (owner);

create table public.group_members (
  group_id uuid not null references public.groups(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'invited' check (status in ('invited', 'member')),
  invited_by uuid references public.profiles(id) on delete set null,
  joined_at timestamptz not null default now(),
  last_read timestamptz not null default now(),
  primary key (group_id, user_id)
);
create index group_members_user on public.group_members (user_id);

create table public.posts (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.groups(id) on delete cascade,
  by_user uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('watched', 'want', 'talk', 'pick')),
  title_id text not null,
  title jsonb not null,
  rating smallint check (rating between 1 and 5),
  body text not null default '' check (char_length(body) <= 500),
  spoiler boolean not null default false,
  hidden boolean not null default false,   -- "Keep this off my groups"
  created_at timestamptz not null default now(),
  check (public.valid_title(title_id, title))
);
create unique index posts_watched_once on public.posts (group_id, by_user, title_id) where kind = 'watched';
create index posts_wall on public.posts (group_id, created_at desc);
create index posts_by on public.posts (by_user, title_id);
alter table public.groups add foreign key (pick) references public.posts(id) on delete set null;

create table public.replies (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  by_user uuid not null references public.profiles(id) on delete cascade,
  body text not null check (char_length(btrim(body)) between 1 and 500),
  spoiler boolean not null default false,
  created_at timestamptz not null default now()
);
create index replies_post on public.replies (post_id, created_at);
create index replies_by on public.replies (by_user);

create table public.post_in (
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);
create index post_in_user on public.post_in (user_id);

create table public.off_wall (
  user_id uuid not null references public.profiles(id) on delete cascade,
  title_id text not null,
  primary key (user_id, title_id)
);

-- Nobody can read or write these tables directly. Everything goes through the functions below, and each one checks who's asking.
alter table public.groups        enable row level security;
alter table public.group_members enable row level security;
alter table public.posts         enable row level security;
alter table public.replies       enable row level security;
alter table public.post_in       enable row level security;
alter table public.off_wall      enable row level security;
revoke all on public.groups, public.group_members, public.posts, public.replies, public.post_in, public.off_wall from anon, authenticated;

-- ---------- helpers, not callable from the app ----------
create function public.fits_wall(p_show text, p_title jsonb) returns boolean language sql immutable set search_path = '' as $$
  select case p_show when 'all' then true when 'shared' then false
    when 'Anime' then coalesce((p_title->>'anime')::boolean, false)
    else coalesce(p_title->'genres' ? p_show, false) end
$$;

create function public.need_member(p_group uuid) returns uuid language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.group_members where group_id = p_group and user_id = auth.uid() and status = 'member') then
    raise exception 'You’re not in this group.';
  end if;
  return auth.uid();
end $$;

create function public.need_owner(p_group uuid) returns uuid language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists (select 1 from public.groups where id = p_group and owner = auth.uid()) then
    raise exception 'Only the person who started the group can do that.';
  end if;
  return auth.uid();
end $$;

-- Whose turn comes after p_after, in the order people joined.
create function public.next_turn(p_group uuid, p_after uuid) returns uuid language sql stable security definer set search_path = '' as $$
  with m as (select user_id, row_number() over (order by joined_at, user_id) n from public.group_members where group_id = p_group and status = 'member')
  select user_id from m order by (n > coalesce((select n from m where user_id = p_after), 0)) desc, n limit 1
$$;

create function public.can_pick(p_group uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select p.id is null or p.created_at < now() - interval '7 days' or not exists (
    select 1 from public.group_members m where m.group_id = g.id and m.status = 'member'
      and not exists (select 1 from public.watched w where w.user_id = m.user_id and w.title_id = p.title_id))
  from public.groups g left join public.posts p on p.id = g.pick where g.id = p_group
$$;

-- ---------- posting by itself ----------
create function public.watched_to_walls() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'DELETE' then
    delete from public.posts where by_user = old.user_id and title_id = old.title_id and kind = 'watched';
    return old;
  elsif tg_op = 'UPDATE' then
    update public.posts set rating = new.rating where by_user = new.user_id and title_id = new.title_id and kind = 'watched';
    return new;
  end if;
  insert into public.posts (group_id, by_user, kind, title_id, title, rating)
    select g.id, new.user_id, 'watched', new.title_id, new.title, new.rating
    from public.groups g join public.group_members m on m.group_id = g.id and m.user_id = new.user_id and m.status = 'member'
    where public.fits_wall(g.show, new.title)
      and not exists (select 1 from public.off_wall o where o.user_id = new.user_id and o.title_id = new.title_id)
    on conflict do nothing;
  return new;
end $$;
create trigger watched_to_walls after insert or update or delete on public.watched
  for each row execute function public.watched_to_walls();

-- If the person who started a group deletes their account, the longest-standing member takes over.
create function public.hand_over_groups() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.groups g set owner = n.user_id
    from (select distinct on (group_id) group_id, user_id from public.group_members
          where status = 'member' and user_id <> old.id order by group_id, joined_at, user_id) n
    where g.id = n.group_id and g.owner = old.id;
  -- Clear their turns, picks and posts here, in order, so nothing is left pointing at something that's gone.
  update public.groups g set turn = nullif(public.next_turn(g.id, old.id), old.id) where g.turn = old.id;
  update public.groups g set pick = null from public.posts p where p.id = g.pick and p.by_user = old.id;
  delete from public.posts where by_user = old.id;
  return old;
end $$;
create trigger hand_over_groups before delete on public.profiles for each row execute function public.hand_over_groups();

-- ---------- what the app shows ----------
create function public.load_groups() returns jsonb language sql stable security definer set search_path = '' as $$
  with mine as (
    select g.*, m.last_read from public.groups g join public.group_members m on m.group_id = g.id
    where m.user_id = auth.uid() and m.status = 'member'
  ), asked as (
    select g.*, m.invited_by from public.groups g join public.group_members m on m.group_id = g.id
    where m.user_id = auth.uid() and m.status = 'invited'
  ), shown as (
    select p.* from mine g cross join lateral (
      select * from public.posts x where x.group_id = g.id and not x.hidden order by (x.id is not distinct from g.pick) desc, x.created_at desc limit 80) p
  ), near as (
    select distinct m.user_id from public.group_members m where m.group_id in (select id from mine union select id from asked)
  )
  select jsonb_build_object(
    'groups', coalesce((select jsonb_agg(jsonb_build_object(
        'id', g.id, 'name', g.name, 'owner', g.owner, 'show', g.show, 'pick', g.pick,
        'turn', coalesce(g.turn, public.next_turn(g.id, null)), 'canPick', public.can_pick(g.id),
        'members', (select jsonb_agg(m.user_id order by m.joined_at, m.user_id) from public.group_members m where m.group_id = g.id and m.status = 'member'),
        'invited', coalesce((select jsonb_agg(m.user_id order by m.joined_at) from public.group_members m where m.group_id = g.id and m.status = 'invited'), '[]'),
        'unread', exists (select 1 from public.posts p where p.group_id = g.id and not p.hidden and p.by_user <> auth.uid() and p.created_at > g.last_read)
               or exists (select 1 from public.replies r join public.posts p on p.id = r.post_id where p.group_id = g.id and not p.hidden and r.by_user <> auth.uid() and r.created_at > g.last_read)
      ) order by greatest(g.created_at, (select max(p.created_at) from public.posts p where p.group_id = g.id and not p.hidden)) desc) from mine g), '[]'),
    'invites', coalesce((select jsonb_agg(jsonb_build_object('id', a.id, 'name', a.name, 'show', a.show, 'from', coalesce(a.invited_by, a.owner),
        'members', (select jsonb_agg(m.user_id order by m.joined_at) from public.group_members m where m.group_id = a.id and m.status = 'member'))) from asked a), '[]'),
    'people', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name, 'username', p.username)) from public.profiles p join near on near.user_id = p.id), '[]'),
    'off', coalesce((select jsonb_agg(title_id) from public.off_wall where user_id = auth.uid()), '[]'),
    'posts', coalesce((select jsonb_agg(jsonb_build_object(
        'id', p.id, 'group', p.group_id, 'by', p.by_user, 'kind', p.kind, 'title', p.title, 'rating', p.rating, 'spoiler', p.spoiler,
        'at', floor(extract(epoch from p.created_at) * 1000),
        -- Spoilers aren't even sent to people who haven't watched it.
        'text', case when p.spoiler and p.body <> '' and not k.ok and p.by_user <> auth.uid() then '…' else p.body end,
        'seen', case when p.kind = 'pick' then (select count(*) from public.group_members m join public.watched w on w.user_id = m.user_id and w.title_id = p.title_id where m.group_id = p.group_id and m.status = 'member') end,
        'in', coalesce((select jsonb_agg(i.user_id order by i.created_at) from public.post_in i where i.post_id = p.id), '[]'),
        'replies', coalesce((select jsonb_agg(jsonb_build_object('id', r.id, 'by', r.by_user, 'spoiler', r.spoiler,
            'text', case when r.spoiler and not k.ok and r.by_user <> auth.uid() then '…' else r.body end) order by r.created_at) from public.replies r where r.post_id = p.id), '[]')
      ) order by p.created_at desc) from shown p
      cross join lateral (select exists (select 1 from public.watched w where w.user_id = auth.uid() and w.title_id = p.title_id) as ok) k), '[]'))
$$;

-- ---------- groups and members ----------
create function public.invite_to_group(p_group uuid, p_people uuid[]) returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := public.need_member(p_group);
begin
  perform 1 from public.groups where id = p_group for update;
  insert into public.group_members (group_id, user_id, invited_by)
    select p_group, u, me from unnest(p_people) u where public.is_friend(u) on conflict do nothing;
  if (select count(*) from public.group_members where group_id = p_group) > 50 then raise exception 'A group can have up to 50 people.'; end if;
end $$;

create function public.create_group(p_name text, p_show text, p_people uuid[]) returns uuid language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); g uuid;
begin
  if me is null then raise exception 'Please sign in first.'; end if;
  if (select count(*) from public.groups where owner = me) >= 50 then raise exception 'You’ve started a lot of groups. Delete one first.'; end if;
  insert into public.groups (name, owner, show, turn) values (btrim(p_name), me, p_show, me) returning id into g;
  insert into public.group_members (group_id, user_id, status) values (g, me, 'member');
  perform public.invite_to_group(g, p_people);
  return g;
end $$;

create function public.answer_group_invite(p_group uuid, p_join boolean) returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_join then
    update public.group_members set status = 'member', joined_at = now(), last_read = now()
      where group_id = p_group and user_id = auth.uid() and status = 'invited';
    if not found then raise exception 'That invite isn’t there anymore.'; end if;
  else
    delete from public.group_members where group_id = p_group and user_id = auth.uid() and status = 'invited';
  end if;
end $$;

-- Leaving, being removed, or having an invite canceled. What they wrote in the group goes with them.
create function public.remove_from_group(p_group uuid, p_user uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_user = auth.uid() then perform public.need_member(p_group); else perform public.need_owner(p_group); end if;
  if exists (select 1 from public.groups where id = p_group and owner = p_user) then raise exception 'You started this group, so you can only delete it.'; end if;
  update public.groups set turn = public.next_turn(p_group, p_user) where id = p_group and turn = p_user;
  delete from public.group_members where group_id = p_group and user_id = p_user;
  delete from public.posts where group_id = p_group and by_user = p_user;
  delete from public.replies r using public.posts p where p.id = r.post_id and p.group_id = p_group and r.by_user = p_user;
  delete from public.post_in i using public.posts p where p.id = i.post_id and p.group_id = p_group and i.user_id = p_user;
end $$;

create function public.delete_group(p_group uuid) returns void language plpgsql security definer set search_path = '' as $$
begin perform public.need_owner(p_group); delete from public.groups where id = p_group; end $$;

create function public.set_group_show(p_group uuid, p_show text) returns void language plpgsql security definer set search_path = '' as $$
begin perform public.need_owner(p_group); update public.groups set show = p_show where id = p_group; end $$;

create function public.read_group(p_group uuid) returns void language sql security definer set search_path = '' as $$
  update public.group_members set last_read = now() where group_id = p_group and user_id = auth.uid()
$$;

-- ---------- posts and replies ----------
create function public.post_to_groups(p_groups uuid[], p_kind text, p_title_id text, p_title jsonb, p_text text, p_spoiler boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); g uuid; stars smallint; words text := btrim(coalesce(p_text, ''));
begin
  if p_kind not in ('watched', 'want', 'talk') then raise exception 'Unknown kind of post.'; end if;
  if p_kind = 'watched' then
    select rating into stars from public.watched where user_id = me and title_id = p_title_id;
    if not found then raise exception 'Mark it as watched first.'; end if;
  end if;
  foreach g in array p_groups loop
    perform public.need_member(g);
    if p_kind = 'watched' then
      insert into public.posts (group_id, by_user, kind, title_id, title, rating, body, spoiler)
        values (g, me, p_kind, p_title_id, p_title, stars, words, coalesce(p_spoiler, false) and words <> '')
        on conflict (group_id, by_user, title_id) where kind = 'watched'
        do update set body = excluded.body, spoiler = excluded.spoiler, hidden = false;
      delete from public.off_wall where user_id = me and title_id = p_title_id;
    else
      insert into public.posts (group_id, by_user, kind, title_id, title, body) values (g, me, p_kind, p_title_id, p_title, words);
    end if;
  end loop;
end $$;

create function public.delete_post(p_post uuid) returns void language plpgsql security definer set search_path = '' as $$
declare p public.posts;
begin
  select * into p from public.posts where id = p_post;
  if p.id is null then return; end if;
  if p.by_user <> auth.uid() then perform public.need_owner(p.group_id); else perform public.need_member(p.group_id); end if;
  delete from public.posts where id = p_post;
end $$;

create function public.visible_post(p_post uuid) returns public.posts language plpgsql stable security definer set search_path = '' as $$
declare p public.posts;
begin
  select * into p from public.posts where id = p_post and not hidden;
  if p.id is null then raise exception 'That post isn’t there anymore.'; end if;
  perform public.need_member(p.group_id);
  return p;
end $$;

create function public.add_reply(p_post uuid, p_text text, p_spoiler boolean) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform public.visible_post(p_post);
  insert into public.replies (post_id, by_user, body, spoiler) values (p_post, auth.uid(), btrim(p_text), coalesce(p_spoiler, false));
end $$;

create function public.delete_reply(p_reply uuid) returns void language plpgsql security definer set search_path = '' as $$
declare who uuid; g uuid;
begin
  select r.by_user, p.group_id into who, g from public.replies r join public.posts p on p.id = r.post_id where r.id = p_reply;
  if who is null then return; end if;
  if who <> auth.uid() then perform public.need_owner(g); else perform public.need_member(g); end if;
  delete from public.replies where id = p_reply;
end $$;

create function public.set_in(p_post uuid, p_on boolean) returns void language plpgsql security definer set search_path = '' as $$
declare p public.posts := public.visible_post(p_post);
begin
  if p.kind <> 'want' then raise exception 'That post isn’t asking who’s in.'; end if;
  if p_on then insert into public.post_in (post_id, user_id) values (p_post, auth.uid()) on conflict do nothing;
  else delete from public.post_in where post_id = p_post and user_id = auth.uid(); end if;
end $$;

-- ---------- this week's pick ----------
create function public.set_pick(p_group uuid, p_title_id text, p_title jsonb) returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := public.need_member(p_group); g public.groups; n uuid;
begin
  select * into g from public.groups where id = p_group for update;
  if coalesce(g.turn, public.next_turn(p_group, null)) <> me then raise exception 'It’s not your turn to pick yet.'; end if;
  if not public.can_pick(p_group) then raise exception 'The current pick is still on.'; end if;
  insert into public.posts (group_id, by_user, kind, title_id, title) values (p_group, me, 'pick', p_title_id, p_title) returning id into n;
  update public.groups set pick = n, turn = public.next_turn(p_group, me) where id = p_group;
end $$;

create function public.skip_turn(p_group uuid) returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := public.need_member(p_group);
begin
  update public.groups set turn = public.next_turn(p_group, me)
    where id = p_group and coalesce(turn, public.next_turn(p_group, null)) = me;
  if not found then raise exception 'It’s not your turn right now.'; end if;
end $$;

-- ---------- your own watched posts ----------
create function public.set_comment(p_title_id text, p_text text, p_spoiler boolean) returns void language sql security definer set search_path = '' as $$
  update public.posts set body = btrim(coalesce(p_text, '')), spoiler = coalesce(p_spoiler, false) and btrim(coalesce(p_text, '')) <> ''
    where by_user = auth.uid() and title_id = p_title_id and kind = 'watched' and not hidden
$$;

create function public.set_off_wall(p_title_id text, p_off boolean) returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid();
begin
  if me is null or p_title_id !~ '^(movie|tv):[0-9]{1,10}$' then raise exception 'Unknown title.'; end if;
  if p_off then
    insert into public.off_wall (user_id, title_id) values (me, p_title_id) on conflict do nothing;
    update public.posts set hidden = true where by_user = me and title_id = p_title_id and kind = 'watched';
  else
    delete from public.off_wall where user_id = me and title_id = p_title_id;
    update public.posts set hidden = false where by_user = me and title_id = p_title_id and kind = 'watched';
    insert into public.posts (group_id, by_user, kind, title_id, title, rating)
      select g.id, me, 'watched', w.title_id, w.title, w.rating
      from public.watched w join public.group_members m on m.user_id = me and m.status = 'member' join public.groups g on g.id = m.group_id
      where w.user_id = me and w.title_id = p_title_id and public.fits_wall(g.show, w.title) on conflict do nothing;
  end if;
end $$;

-- ---------- who can call what ----------
revoke execute on function public.valid_show(text), public.fits_wall(text, jsonb), public.need_member(uuid), public.need_owner(uuid),
  public.next_turn(uuid, uuid), public.can_pick(uuid), public.watched_to_walls(), public.hand_over_groups(), public.visible_post(uuid),
  public.load_groups(), public.invite_to_group(uuid, uuid[]), public.create_group(text, text, uuid[]), public.answer_group_invite(uuid, boolean),
  public.remove_from_group(uuid, uuid), public.delete_group(uuid), public.set_group_show(uuid, text), public.read_group(uuid),
  public.post_to_groups(uuid[], text, text, jsonb, text, boolean), public.delete_post(uuid), public.add_reply(uuid, text, boolean),
  public.delete_reply(uuid), public.set_in(uuid, boolean), public.set_pick(uuid, text, jsonb), public.skip_turn(uuid),
  public.set_comment(text, text, boolean), public.set_off_wall(text, boolean) from public, anon, authenticated;
grant execute on function
  public.load_groups(), public.invite_to_group(uuid, uuid[]), public.create_group(text, text, uuid[]), public.answer_group_invite(uuid, boolean),
  public.remove_from_group(uuid, uuid), public.delete_group(uuid), public.set_group_show(uuid, text), public.read_group(uuid),
  public.post_to_groups(uuid[], text, text, jsonb, text, boolean), public.delete_post(uuid), public.add_reply(uuid, text, boolean),
  public.delete_reply(uuid), public.set_in(uuid, boolean), public.set_pick(uuid, text, jsonb), public.skip_turn(uuid),
  public.set_comment(text, text, boolean), public.set_off_wall(text, boolean) to authenticated;

notify pgrst, 'reload schema';
commit;

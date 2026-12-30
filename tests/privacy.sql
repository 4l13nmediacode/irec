-- Runs the real schema against a throwaway Postgres and checks who can see what.
\set ON_ERROR_STOP on
\set QUIET on
create role anon nologin; create role authenticated nologin;
create schema auth; grant usage on schema auth, public to anon, authenticated;
create table auth.users (id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('app.uid', true), '')::uuid $$;
grant execute on function auth.uid() to anon, authenticated;
\i supabase/schema.sql

create function public.ok(label text, pass boolean) returns void language plpgsql as $$
begin if pass is not true then raise exception 'FAIL %', label; end if; raise notice 'ok   %', label; end $$;
create function public.blocked(label text, q text) returns void language plpgsql as $$
begin
  begin execute q; exception when others then raise notice 'ok   % (blocked: %)', label, left(sqlerrm, 70); return; end;
  raise exception 'FAIL % was allowed', label;
end $$;
grant execute on function public.ok(text, boolean), public.blocked(text, text) to anon, authenticated;

insert into auth.users select ('00000000-0000-0000-0000-00000000000' || n)::uuid from generate_series(1, 4) n;
\set ann '''00000000-0000-0000-0000-000000000001'''
\set bob '''00000000-0000-0000-0000-000000000002'''
\set cat '''00000000-0000-0000-0000-000000000003'''
\set dan '''00000000-0000-0000-0000-000000000004'''
\set movie '''{"id":"movie:1","name":"Cast Away","year":2000}'''

set role authenticated;
set app.uid = :ann; insert into profiles (id, username, name) values (:ann, 'ann', 'Ann');
insert into watched (title_id, title, rating) values ('movie:1', :movie, 5);
insert into want (title_id, title) values ('movie:1', :movie);
insert into lists (id, name) values ('11111111-1111-1111-1111-111111111111', '5 deserted island movies');
insert into list_items (list_id, title_id, title) values ('11111111-1111-1111-1111-111111111111', 'movie:1', :movie);
set app.uid = :bob; insert into profiles (id, username, name) values (:bob, 'bob', 'Bob');
set app.uid = :cat; insert into profiles (id, username, name) values (:cat, 'cat', 'Cat');

set app.uid = :bob;
select ok('stranger sees no profile, watched, want, lists or items', (select count(*) from profiles) = 1 and (select count(*) from watched) + (select count(*) from want) + (select count(*) from lists) + (select count(*) from list_items) = 0);
select blocked('stranger suggesting', format('insert into suggestions (to_user, title_id, title) values (%L, %L, %L)', :ann, 'movie:1', :movie));
select blocked('writing a friendship directly', format('insert into friendships values (%L, %L, %L)', :ann, :bob, 'accepted'));
select blocked('adding to someone else’s list', format('insert into list_items (list_id, title_id, title) values (%L, %L, %L)', '11111111-1111-1111-1111-111111111111', 'movie:1', :movie));
select blocked('writing as someone else', format('insert into watched (user_id, title_id, title) values (%L, %L, %L)', :ann, 'movie:2', '{"id":"movie:2","name":"x"}'));
select ok('request sent', send_friend_request('@Ann') = 'sent');
select ok('pending: name visible, lists still hidden', (select count(*) from profiles) = 2 and (select count(*) from watched) = 0);
select blocked('accepting your own request', format('select accept_friend(%L)', :ann));
select blocked('flipping it to accepted', 'update friendships set status = ''accepted''');

set app.uid = :ann; select accept_friend(:bob);
set app.uid = :bob;
select ok('friend sees watched, want, list and item', (select count(*) from watched) = 1 and (select count(*) from want) = 1 and (select count(*) from lists) = 1 and (select count(*) from list_items) = 1);
update watched set rating = 1; delete from watched; delete from lists;
set app.uid = :ann;
select ok('friend can’t change or delete your things', (select rating from watched) = 5 and (select count(*) from lists) = 1);

-- Ann and Cat become friends through an invite link that carries a title.
insert into invites (title_id, title, note) values ('movie:1', :movie, 'Trust me');
select blocked('making an invite that never expires', 'insert into invites (expires_at) values (now() + interval ''9 years'')');
select code as code from invites \gset
set app.uid = ''; set role anon;
select ok('invite shows name, title, note and stars before sign-up', peek_invite(:'code') = jsonb_build_object('name', 'Ann', 'title', :movie::jsonb, 'note', 'Trust me', 'rating', 5));
select ok('wrong code shows nothing', peek_invite('nope') is null);
select blocked('signed-out reading', 'select * from profiles');
set role authenticated; set app.uid = :cat;
select ok('cat can’t read invite codes', (select count(*) from invites) = 0);
select accept_invite(:'code');
select ok('invite makes friends', is_friend(:ann));
select ok('and delivers the suggestion', (select note from suggestions where to_user = :cat) = 'Trust me');
select accept_invite(:'code');
select blocked('expired or fake invite', 'select accept_invite(''nope'')');

-- Private suggestions: Ann -> Bob private. Cat is Ann's friend too and must not see it.
set app.uid = :ann;
insert into suggestions (to_user, title_id, title, note, private) values (:bob, 'movie:1', :movie, 'secret', true);
set app.uid = :bob; select ok('receiver sees the private one', (select count(*) from suggestions where note = 'secret') = 1);
select ok('friend sees Ann’s open suggestion to Cat', (select count(*) from suggestions where to_user = :cat) = 1);
insert into dismissals (suggestion_id) select id from suggestions where note = 'secret';
select id as secret from suggestions where note = 'secret' \gset
set app.uid = :ann; select ok('sender can’t tell it was dismissed', (select count(*) from dismissals) = 0);
set app.uid = :cat;
select ok('other friends don’t see the private one', (select count(*) from suggestions where note = 'secret') = 0);
select ok('friends of friends stay hidden', (select count(*) from profiles where id = :bob) = 0);
select blocked('dismissing someone else’s', format('insert into dismissals (suggestion_id) values (%L)', :'secret'));

-- Bad data
select blocked('6 stars', format('insert into watched (title_id, title, rating) values (%L, %L, 6)', 'movie:1', :movie));
select blocked('poster pointing at another site', format('insert into watched (title_id, title) values (%L, %L)', 'movie:9', '{"id":"movie:9","name":"x","poster":"//evil.com/a.jpg"}'));
select blocked('changing a username', 'update profiles set username = ''ann2''');
insert into watched (title_id, title) values ('movie:1', :movie); select ok('watched without stars', (select rating is null from watched where user_id = :cat));

set app.uid = :ann; select remove_friend(:bob);
set app.uid = :bob; select ok('removing a friend hides everything again', (select count(*) from watched where user_id = :ann) = 0 and (select count(*) from lists) = 0);
set app.uid = :ann; select delete_my_account();
reset role; select ok('deleting an account clears its data', (select count(*) from profiles) = 2 and (select count(*) from watched where user_id = :ann) = 0 and (select count(*) from lists) = 0);

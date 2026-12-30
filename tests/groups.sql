-- Group privacy, checked on a throwaway Postgres that already has 1.0 data in it. Never run this on the real database.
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
  begin execute q; exception when others then raise notice 'ok   % (blocked: %)', label, left(sqlerrm, 60); return; end;
  raise exception 'FAIL % was allowed', label;
end $$;
grant execute on function public.ok(text, boolean), public.blocked(text, text) to anon, authenticated;

-- 1 Ann, 2 Bob, 3 Cat, 4 Dan. Friends: Ann-Bob, Bob-Cat. Dan knows nobody. Ann rated something before 2.0.
insert into auth.users select ('00000000-0000-0000-0000-00000000000' || n)::uuid from generate_series(1, 4) n;
insert into profiles (id, username, name) values ('00000000-0000-0000-0000-000000000001','ann','Ann'),('00000000-0000-0000-0000-000000000002','bob','Bob'),('00000000-0000-0000-0000-000000000003','cat','Cat'),('00000000-0000-0000-0000-000000000004','dan','Dan');
insert into friendships values ('00000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000002','accepted'),('00000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-000000000003','accepted');
insert into watched values ('00000000-0000-0000-0000-000000000001','movie:9','{"id":"movie:9","name":"Old one","genres":["Horror"]}',4);
\i supabase/2.0-groups.sql
\set ann '''00000000-0000-0000-0000-000000000001'''
\set bob '''00000000-0000-0000-0000-000000000002'''
\set cat '''00000000-0000-0000-0000-000000000003'''
\set dan '''00000000-0000-0000-0000-000000000004'''
\set scary '''{"id":"movie:1","name":"The Thing","year":1982,"anime":false,"genres":["Horror","Sci-Fi"]}'''
\set funny '''{"id":"movie:2","name":"Paddington 2","anime":false,"genres":["Comedy"]}'''
create function public.wall() returns jsonb language sql stable as $$ select public.load_groups()->'posts' $$;
grant execute on function public.wall() to authenticated;

set role authenticated;
set app.uid = :ann;
select ok('1.0 data is still there', (select rating from watched) = 4);
select create_group('Horror night', 'Horror', array[:bob, :dan]::uuid[]) as g \gset
select ok('friend invited, stranger left out', load_groups()->'groups'->0->'invited' = jsonb_build_array(:bob));
select ok('nothing from before the group shows', jsonb_array_length(wall()) = 0);
select blocked('reading the tables directly', 'select * from posts'); select blocked('writing them directly', 'insert into group_members values (gen_random_uuid(), gen_random_uuid())');
select blocked('calling a helper', 'select can_pick(gen_random_uuid())');

set app.uid = :bob;
select ok('invite says who and what', load_groups()->'invites'->0->>'name' = 'Horror night' and load_groups()->'invites'->0->>'from' = :ann and jsonb_array_length(load_groups()->'groups') = 0);
select blocked('invited but not joined: posting', format('select post_to_groups(array[%L]::uuid[], ''want'', ''movie:1'', %L, '''', false)', :'g', :scary));
select answer_group_invite(:'g', true); select invite_to_group(:'g', array[:cat]::uuid[]);
set app.uid = :cat; select answer_group_invite(:'g', true);
select ok('Cat sees Ann’s name through the group', load_groups()->'people' @> '[{"name":"Ann"}]');
select ok('but not Ann’s own page', (select count(*) from watched where user_id = :ann) = 0 and (select count(*) from profiles where id = :ann) = 0);

-- posting by itself
set app.uid = :ann;
insert into watched (title_id, title, rating) values ('movie:1', :scary, 5), ('movie:2', :funny, 3);
select ok('horror lands on the horror wall, comedy doesn’t', jsonb_array_length(wall()) = 1 and wall()->0->>'rating' = '5');
update watched set rating = 4 where title_id = 'movie:1'; select ok('changing stars updates the post', wall()->0->>'rating' = '4');
select set_comment('movie:1', 'The dog did it', true); select wall()->0->>'id' as p \gset
select add_reply(:'p', 'Also the ending', true);
set app.uid = :cat;
select ok('spoilers aren’t sent before you watch it', wall()::text not like '%dog%' and wall()::text not like '%ending%' and (wall()->0->>'spoiler')::boolean);
select add_reply(:'p', 'Tonight!', false); select wall()->0->'replies'->0->>'id' as r \gset
insert into watched (title_id, title) values ('movie:1', :scary);
select ok('and they open once you have', wall()::text like '%dog%' and wall()::text like '%ending%');
select blocked('deleting someone else’s post', format('select delete_post(%L)', :'p')); select blocked('deleting someone else’s reply', format('select delete_reply(%L)', :'r'));
select blocked('removing a member', format('select remove_from_group(%L, %L)', :'g', :ann)); select blocked('changing the genre', format('select set_group_show(%L, ''all'')', :'g'));

-- keeping things off
set app.uid = :ann; select set_off_wall('movie:1', true); select ok('my post is off', not wall() @> jsonb_build_array(jsonb_build_object('id', :'p')));
set app.uid = :cat; select ok('and nobody else sees it', not wall() @> jsonb_build_array(jsonb_build_object('id', :'p'))); select blocked('replying to it', format('select add_reply(%L, ''hi'', false)', :'p'));
set app.uid = :ann; select set_off_wall('movie:1', false); select ok('bringing it back keeps comment and replies', wall()::text like '%dog%' and wall()::text like '%Tonight%');

-- who's in, picks and turns
select post_to_groups(array[:'g']::uuid[], 'want', 'movie:2', :funny, 'Friday?', false);
select ok('posted by hand past the genre', wall()->0->>'kind' = 'want'); select wall()->0->>'id' as w \gset
set app.uid = :bob; select set_in(:'w', true); select set_in(:'w', true); select ok('Bob is in, once', wall()->0->'in' = jsonb_build_array(:bob));
select blocked('picking out of turn', format('select set_pick(%L, ''movie:2'', %L)', :'g', :funny)); select blocked('faking a pick', format('select post_to_groups(array[%L]::uuid[], ''pick'', ''movie:2'', %L, '''', false)', :'g', :funny));
select blocked('saying you watched what you didn’t', format('select post_to_groups(array[%L]::uuid[], ''watched'', ''movie:2'', %L, '''', false)', :'g', :funny));
set app.uid = :ann; select set_pick(:'g', 'movie:1', :scary);
select ok('Bob’s turn next, pick still on, 2 of 3 watched', load_groups()->'groups'->0->>'turn' = :bob and not (load_groups()->'groups'->0->>'canPick')::boolean and (select (x->>'seen')::int from jsonb_array_elements(wall()) x where x->>'kind' = 'pick') = 2);
set app.uid = :bob; select blocked('picking too early', format('select set_pick(%L, ''movie:2'', %L)', :'g', :funny));
insert into watched (title_id, title) values ('movie:1', :scary); select ok('everyone’s watched it, so Bob can pick', (load_groups()->'groups'->0->>'canPick')::boolean);
select skip_turn(:'g'); select ok('skipping passes it to Cat', load_groups()->'groups'->0->>'turn' = :cat);

-- Dan, outside
set app.uid = :dan; select ok('outsider sees nothing', load_groups() = '{"groups":[],"invites":[],"people":[],"off":[],"posts":[]}');
select blocked('outsider posting', format('select post_to_groups(array[%L]::uuid[], ''talk'', ''movie:1'', %L, '''', false)', :'g', :scary));
select blocked('outsider replying', format('select add_reply(%L, ''hi'', false)', :'p')); select blocked('outsider joining', format('select answer_group_invite(%L, true)', :'g'));
select blocked('outsider inviting', format('select invite_to_group(%L, array[]::uuid[])', :'g')); select blocked('outsider deleting it', format('select delete_group(%L)', :'g'));
set role anon; set app.uid = ''; select blocked('signed out', 'select load_groups()'); set role authenticated;

-- leaving, removing, deleting
set app.uid = :cat; select remove_from_group(:'g', :cat); select ok('left: sees nothing', jsonb_array_length(wall()) = 0);
set app.uid = :ann; select ok('and what they wrote is gone', wall()::text not like '%Tonight%' and not load_groups()->'people' @> '[{"name":"Cat"}]');
select ok('turn moved on from Cat', load_groups()->'groups'->0->>'turn' <> :cat);
select blocked('starter leaving', format('select remove_from_group(%L, %L)', :'g', :ann));
delete from watched where title_id = 'movie:1'; select ok('removing a rating takes the post down', not wall() @> jsonb_build_array(jsonb_build_object('id', :'p')));
select delete_my_account();
set app.uid = :bob; select ok('starter deletes account: Bob takes over', load_groups()->'groups'->0->>'owner' = :bob and jsonb_array_length(load_groups()->'groups'->0->'members') = 1);
select delete_group(:'g'); select ok('group deleted', jsonb_array_length(load_groups()->'groups') = 0);

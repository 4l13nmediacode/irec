// The real thing: accounts and lists in Supabase, movie info through /api/tmdb.
import { createClient } from '@supabase/supabase-js';

export default function supabaseBackend(url, key) {
  const db = createClient(url, key);
  let myId = null;

  // Turns database errors into something a person can read.
  const check = ({ data, error }) => {
    if (!error) return data;
    console.error(error);
    if (error.code === 'P0001') throw new Error(error.message);
    if (error.code === '23505') throw new Error('That’s already taken. Try another one.');
    if (/fetch/i.test(error.message)) throw new Error('No connection. Check your internet and try again.');
    throw new Error('That didn’t save. Please try again.');
  };
  // Supabase hands back at most 1,000 rows at a time, so keep asking until there are no more.
  const all = async (table, columns, ...order) => {
    const rows = [];
    for (;;) {
      let q = db.from(table).select(columns);
      for (const o of order) q = q.order(o, { ascending: o !== 'created_at' });
      const page = check(await q.range(rows.length, rows.length + 999));
      rows.push(...page);
      if (page.length < 1000) return rows;
    }
  };
  const movies = async (params) => {
    let res;
    try { res = await fetch(`/api/tmdb?${new URLSearchParams(params)}`); } catch { throw new Error('No connection. Check your internet and try again.'); }
    const body = await res.json().catch(() => null);
    if (!res.ok) throw new Error(body?.error || 'Movie search isn’t answering right now.');
    return body;
  };
  // Titles saved before groups existed don't know their genres yet, so look them up when they matter.
  const withGenres = async (t) => { if (t.genres) return t; try { const a = await movies({ op: 'about', id: t.id }); return a?.genres ? { ...t, genres: a.genres } : t; } catch { return t; } };
  // Without the 2.0 database step the app still works, just without groups.
  const loadGroups = async () => { const { data, error } = await db.rpc('load_groups'); if (error?.code === 'PGRST202') return null; return check({ data, error }); };
  const call = (fn, args) => db.rpc(fn, args).then(check);
  const row = (t, extra) => ({ title_id: t.id, title: t, ...extra });

  return {
    demo: false,

    onAuth(tell) {
      const { data } = db.auth.onAuthStateChange((_event, session) => { myId = session?.user?.id ?? null; tell(myId); });
      return () => data.subscription.unsubscribe();
    },
    async signIn(email, password) {
      const { error } = await db.auth.signInWithPassword({ email, password });
      if (error) throw new Error(error.code === 'invalid_credentials' ? 'That email and password don’t match.' : error.message);
    },
    async signUp(email, password) {
      const { data, error } = await db.auth.signUp({ email, password });
      if (error) throw new Error(error.message);
      if (!data.session) throw new Error('Check your email for a link to finish signing up, then come back and sign in.');
    },
    signOut: () => db.auth.signOut(),
    deleteAccount: async () => { check(await db.rpc('delete_my_account')); await db.auth.signOut({ scope: 'local' }); },

    async createProfile(name, username) {
      const { error } = await db.from('profiles').insert({ id: myId, name: name.trim(), username });
      if (error?.code === '23505') throw new Error('Someone already has that username. Try another one.');
      check({ error });
    },

    async load() {
      const [people, ships, watched, want, lists, items, suggestions, dismissed, walls] = await Promise.all([
        all('profiles', 'id,name,username', 'id'), all('friendships', 'requester,addressee,status', 'requester', 'addressee'),
        all('watched', 'user_id,title_id,title,rating,created_at', 'created_at', 'user_id', 'title_id'),
        all('want', 'user_id,title_id,title,created_at', 'created_at', 'user_id', 'title_id'),
        all('lists', 'id,owner,name,created_at', 'created_at', 'id'), all('list_items', 'list_id,title_id,title,created_at', 'created_at', 'list_id', 'title_id'),
        all('suggestions', 'id,from_user,to_user,title_id,title,note,private,created_at', 'created_at', 'id'), all('dismissals', 'suggestion_id', 'suggestion_id'), loadGroups(),
      ]);
      const other = (f) => (f.requester === myId ? f.addressee : f.requester);
      return {
        me: people.find((p) => p.id === myId) || null,
        people: Object.fromEntries([...(walls?.people || []), ...people].map((p) => [p.id, p])),
        ...(walls && { groups: walls.groups, groupInvites: walls.invites, posts: walls.posts, offWall: walls.off }),
        friends: ships.filter((f) => f.status === 'accepted').map(other),
        incoming: ships.filter((f) => f.status === 'pending' && f.addressee === myId).map(other),
        outgoing: ships.filter((f) => f.status === 'pending' && f.requester === myId).map(other),
        watched: watched.map((w) => ({ user: w.user_id, title: w.title, rating: w.rating })),
        want: want.map((w) => ({ user: w.user_id, title: w.title })),
        lists: lists.map((l) => ({ id: l.id, owner: l.owner, name: l.name, items: items.filter((i) => i.list_id === l.id).map((i) => i.title).reverse() })),
        suggestions: suggestions.map((s) => ({ id: s.id, from: s.from_user, to: s.to_user, title: s.title, note: s.note, private: s.private })),
        dismissed: dismissed.map((d) => d.suggestion_id),
      };
    },

    async setWatched(title, rating) {
      const t = await withGenres(title);
      check(await db.from('watched').upsert(row(t, { user_id: myId, rating }), { onConflict: 'user_id,title_id' }));
      check(await db.from('want').delete().eq('user_id', myId).eq('title_id', t.id));
    },
    unwatch: async (id) => check(await db.from('watched').delete().eq('user_id', myId).eq('title_id', id)),
    async setWant(t, on) {
      check(on ? await db.from('want').upsert(row(t, { user_id: myId }), { onConflict: 'user_id,title_id', ignoreDuplicates: true })
        : await db.from('want').delete().eq('user_id', myId).eq('title_id', t.id));
    },
    createList: async (name) => check(await db.from('lists').insert({ name: name.trim() }).select('id').single()).id,
    renameList: async (id, name) => check(await db.from('lists').update({ name: name.trim() }).eq('id', id)),
    deleteList: async (id) => check(await db.from('lists').delete().eq('id', id)),
    async setListItem(list, t, on) {
      check(on ? await db.from('list_items').upsert(row(t, { list_id: list }), { onConflict: 'list_id,title_id', ignoreDuplicates: true })
        : await db.from('list_items').delete().eq('list_id', list).eq('title_id', t.id));
    },
    // Suggesting the same title to the same friend twice replaces the first one.
    async suggest(t, to, note, isPrivate) {
      check(await db.from('suggestions').delete().eq('from_user', myId).eq('title_id', t.id).in('to_user', to));
      check(await db.from('suggestions').insert(to.map((f) => row(t, { to_user: f, note: note.trim(), private: isPrivate }))));
    },
    unsuggest: async (id) => check(await db.from('suggestions').delete().eq('id', id)),
    async dismiss(id, on) {
      check(on ? await db.from('dismissals').upsert({ user_id: myId, suggestion_id: id }, { onConflict: 'user_id,suggestion_id', ignoreDuplicates: true })
        : await db.from('dismissals').delete().eq('suggestion_id', id));
    },

    requestFriend: async (username) => check(await db.rpc('send_friend_request', { p_username: username })),
    acceptFriend: async (id) => check(await db.rpc('accept_friend', { p_requester: id })),
    removeFriend: async (id) => check(await db.rpc('remove_friend', { p_other: id })),
    createInvite: async (t, note) => check(await db.from('invites').insert({ note: (note || '').trim(), ...(t ? row(t) : {}) }).select('code').single()).code,
    peekInvite: async (code) => check(await db.rpc('peek_invite', { p_code: code })),
    acceptInvite: async (code) => check(await db.rpc('accept_invite', { p_code: code })),

    search: (q) => movies({ op: 'search', q }),
    popular: () => movies({ op: 'popular' }),
    createGroup: (name, show, to) => call('create_group', { p_name: name, p_show: show, p_people: to }),
    joinGroup: (id) => call('answer_group_invite', { p_group: id, p_join: true }),
    declineGroup: (id) => call('answer_group_invite', { p_group: id, p_join: false }),
    leaveGroup: (id, owner) => (owner ? call('delete_group', { p_group: id }) : call('remove_from_group', { p_group: id, p_user: myId })),
    inviteToGroup: (id, to) => call('invite_to_group', { p_group: id, p_people: to }),
    removeFromGroup: (id, user) => call('remove_from_group', { p_group: id, p_user: user }),
    setGroupShow: (id, show) => call('set_group_show', { p_group: id, p_show: show }),
    readGroup: (id) => call('read_group', { p_group: id }),
    post: (groups, kind, t, text, spoiler) => call('post_to_groups', { p_groups: groups, p_kind: kind, p_title_id: t.id, p_title: t, p_text: text, p_spoiler: spoiler }),
    deletePost: (id) => call('delete_post', { p_post: id }),
    reply: (post, text, spoiler) => call('add_reply', { p_post: post, p_text: text, p_spoiler: spoiler }),
    deleteReply: (_post, id) => call('delete_reply', { p_reply: id }),
    setIn: (post, on) => call('set_in', { p_post: post, p_on: on }),
    setPick: (id, t) => call('set_pick', { p_group: id, p_title_id: t.id, p_title: t }),
    skipTurn: (id) => call('skip_turn', { p_group: id }),
    setComment: (t, text, spoiler) => call('set_comment', { p_title_id: t.id, p_text: text, p_spoiler: spoiler }),
    setOffWall: (t, off) => call('set_off_wall', { p_title_id: t.id, p_off: off }),

    about: (id) => movies({ op: 'about', id }),
    where: (id) => movies({ op: 'where', id }),
  };
}

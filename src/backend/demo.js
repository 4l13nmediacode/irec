// Made-up friends and titles, so the app can be tried before any accounts are connected.
import { matches } from '../match.js';

const T = {};
const add = (key, id, name, kind, year, on, anime = false) => { T[key] = { t: { id, kind, anime, name, year, poster: null }, on }; };
add('cast', 'movie:1', 'Cast Away', 'movie', 2000, 'Prime Video'); add('spirit', 'movie:2', 'Spirited Away', 'movie', 2001, 'HBO Max', true);
add('bride', 'movie:3', 'The Princess Bride', 'movie', 1987, 'Disney+'); add('sever', 'tv:4', 'Severance', 'show', 2022, 'Apple TV+');
add('frieren', 'tv:5', 'Frieren', 'show', 2023, 'Crunchyroll', true); add('knives', 'movie:6', 'Knives Out', 'movie', 2019, 'Netflix');
add('bear', 'tv:7', 'The Bear', 'show', 2022, 'Hulu'); add('bebop', 'tv:8', 'Cowboy Bebop', 'show', 1998, 'Crunchyroll', true);
add('paddy', 'movie:9', 'Paddington 2', 'movie', 2017, null); add('fury', 'movie:10', 'Mad Max: Fury Road', 'movie', 2015, 'HBO Max');
add('jurassic', 'movie:11', 'Jurassic Park', 'movie', 1993, 'Peacock'); add('parasite', 'movie:12', 'Parasite', 'movie', 2019, 'Hulu');
add('flea', 'tv:13', 'Fleabag', 'show', 2016, 'Prime Video'); add('death', 'tv:14', 'Death Note', 'show', 2006, 'Netflix', true);
add('dark', 'tv:15', 'Dark', 'show', 2017, 'Netflix'); add('thing', 'movie:16', 'The Thing', 'movie', 1982, null);
add('heredit', 'movie:19', 'Hereditary', 'movie', 2018, 'HBO Max'); add('perfect', 'movie:20', 'Perfect Blue', 'movie', 1997, null, true);
add('shining', 'movie:21', 'The Shining', 'movie', 1980, null); add('little', 'movie:22', 'Little Women', 'movie', 2019, 'Hulu');
add('getout', 'movie:17', 'Get Out', 'movie', 2017, null); add('dune', 'movie:18', 'Dune', 'movie', 2021, 'Netflix');

const ABOUT = {
  "cast": "A delivery company manager survives a plane crash and washes up alone on a remote island, where he has to learn to feed himself, stay sane and find a way home.",
  "spirit": "A ten-year-old girl wanders into a bathhouse for spirits. To save her parents and get home, she takes a job there.",
  "bride": "A farm boy turned swashbuckler sets out to rescue his true love, with help from a swordsman, a giant and a lot of good lines.",
  "sever": "Office workers have a procedure that splits their work memories from their home memories. Then one of them starts to wonder what the job is really for.",
  "frieren": "An elf mage who barely ages outlives the heroes she once traveled with. Regretting how little she knew them, she sets out again, learning what people meant to her along the way.",
  "knives": "A famous mystery writer is found dead after his birthday party, and a charming detective suspects everyone in the family.",
  "bear": "A gifted chef comes home to Chicago to run his family’s struggling sandwich shop, along with its debts and its stubborn crew.",
  "bebop": "A crew of broke bounty hunters drifts through space chasing criminals, a decent meal and the pasts they’d rather forget.",
  "paddy": "Paddington finds the perfect birthday present for his aunt, but when it’s stolen he gets the blame and has to clear his name.",
  "fury": "In a desert wasteland, a drifter and a rebel driver race to get a tyrant’s captives to safety with his whole army behind them.",
  "jurassic": "Scientists get an early tour of an island park filled with living dinosaurs. Then the power goes out.",
  "parasite": "A family with no money talks its way, one by one, into jobs in a wealthy household, and the plan goes further than anyone expected.",
  "flea": "A sharp, messy woman in London tries to hold together her family, her café and her love life, and tells you all about it as she goes.",
  "death": "A top student finds a notebook that kills anyone whose name is written in it, and a brilliant detective sets out to stop him.",
  "dark": "When a child goes missing in a small German town, four families discover that their secrets are tied together across generations.",
  "thing": "Researchers at an Antarctic base find something in the ice that can look like any one of them.",
  "getout": "A young man visits his girlfriend’s parents for the weekend, and their friendliness starts to feel very wrong.",
  "dune": "A noble family takes over the only planet that produces the most valuable substance in the universe, and walks into a trap."
};

Object.assign(ABOUT, {
  heredit: 'After her secretive mother dies, a woman and her family start to unravel, and what they have inherited turns out to be worse than grief.',
  perfect: 'A pop singer leaves her group to become an actress. Then a stalker, a strange website and her own doubts blur what’s real.',
  shining: 'A writer takes a winter job looking after an empty mountain hotel with his wife and son. The hotel has other plans.',
  little: 'Four sisters grow up, argue, fall in love and chase very different dreams in the years after the Civil War.',
});
for (const [k, g] of Object.entries({"cast": ["Drama"], "spirit": ["Family", "Fantasy"], "bride": ["Comedy", "Romance", "Fantasy"], "sever": ["Drama", "Sci-Fi"], "frieren": ["Fantasy"], "knives": ["Comedy", "Crime"], "bear": ["Comedy", "Drama"], "bebop": ["Action", "Sci-Fi"], "paddy": ["Comedy", "Family"], "fury": ["Action", "Sci-Fi"], "jurassic": ["Action", "Sci-Fi"], "parasite": ["Thriller", "Drama"], "flea": ["Comedy", "Drama"], "death": ["Crime"], "dark": ["Sci-Fi", "Drama", "Crime"], "thing": ["Horror", "Sci-Fi"], "getout": ["Horror", "Thriller"], "dune": ["Sci-Fi"], "heredit": ["Horror"], "perfect": ["Horror", "Thriller"], "shining": ["Horror"], "little": ["Drama", "Romance"]})) T[k].t.genres = g;

const w = (user, ...pairs) => pairs.map(([k, rating]) => ({ user, title: T[k].t, rating }));
let n = 0;
const r = (by, text, spoiler = false) => ({ id: 'r' + n++, by, text, spoiler });
const post = (id, group, by, kind, k, hours, more) => ({ id, group, by, kind, title: T[k].t, at: Date.now() - hours * 3600e3, rating: null, text: '', spoiler: false, in: kind === 'want' ? [by] : [], replies: [], ...more });

const fresh = () => ({
  me: { id: 'me', name: 'You', username: 'you' },
  people: { maya: { id: 'maya', name: 'Maya', username: 'maya' }, leo: { id: 'leo', name: 'Leo', username: 'leo' }, priya: { id: 'priya', name: 'Priya', username: 'priya' }, sam: { id: 'sam', name: 'Sam', username: 'sam' }, nina: { id: 'nina', name: 'Nina', username: 'nina' } },
  friends: ['maya', 'leo', 'priya'], incoming: ['sam'], outgoing: [],
  watched: [
    ...w('maya', ['flea', 5]), ...w('leo', ['fury', 5]), ...w('priya', ['bear', 5]),
    ...w('me', ['frieren', 5], ['knives', 4], ['cast', 5], ['bear', 4], ['spirit', 5], ['sever', 5], ['jurassic', 4], ['bebop', null], ['paddy', 5], ['fury', 4]),
    ...w('maya', ['spirit', 5], ['paddy', 4], ['parasite', 5], ['bride', 4], ['sever', 3]), ...w('leo', ['death', 4], ['bebop', 5], ['cast', 3], ['dark', 5], ['thing', 5]),
    ...w('leo', ['heredit', 4]), ...w('nina', ['dune', 5], ['jurassic', 3], ['little', 4], ['bride', 5]), ...w('priya', ['knives', 4], ['bride', 5], ['frieren', null], ['getout', 5]), ...w('sam', ['jurassic', 5], ['dark', 4]),
  ],
  want: [['me', 'parasite'], ['me', 'bride'], ['maya', 'bear'], ['leo', 'frieren'], ['priya', 'flea']].map(([user, k]) => ({ user, title: T[k].t })),
  lists: [
    ['l1', 'me', '5 deserted island movies', 'cast', 'spirit', 'jurassic', 'paddy', 'fury'], ['l2', 'me', '3 to watch when bored', 'knives', 'bebop', 'bear'],
    ['l3', 'maya', 'Good cry, guaranteed', 'flea', 'spirit', 'paddy'], ['l4', 'maya', 'Watch with your parents', 'bride', 'paddy', 'knives', 'cast'],
    ['l5', 'leo', 'Anime for people who say they hate anime', 'bebop', 'death', 'frieren'], ['l6', 'priya', 'One-night binges', 'bear', 'flea'],
  ].map(([id, owner, name, ...k]) => ({ id, owner, name, items: k.map((x) => T[x].t) })),
  suggestions: [
    ['maya', 'me', 'flea', 'Two short seasons. Trust me.'], ['leo', 'me', 'dark', 'Keep a notepad handy', true], ['me', 'maya', 'sever', 'We need to talk about it'],
    ['me', 'leo', 'frieren', 'Slow, but so worth it'], ['me', 'priya', 'knives', 'Perfect for a rainy night', true], ['maya', 'leo', 'parasite', 'Go in knowing nothing'], ['priya', 'maya', 'bear', 'Stressful in a good way'],
  ].map(([from, to, k, note, priv], i) => ({ id: 's' + i, from, to, title: T[k].t, note, private: !!priv })),
  dismissed: [], offWall: [], read: [],
  groups: [
    { id: 'g1', name: 'Horror night', owner: 'me', show: 'Horror', members: ['leo', 'me', 'priya'], invited: [], pick: 'p1', turn: 'me' },
    { id: 'g2', name: 'Cousins', owner: 'maya', show: 'all', members: ['me', 'maya', 'nina'], invited: [], pick: null, turn: 'me' },
    { id: 'g3', name: 'Books to movies', owner: 'priya', show: 'shared', members: ['priya', 'nina'], invited: ['me'], from: 'priya', pick: null, turn: 'nina' },
  ],
  posts: [
    post('p2', 'g1', 'leo', 'watched', 'heredit', 5, { rating: 4, text: 'Didn’t sleep.', replies: [r('priya', 'I told you not to watch it alone'), r('leo', 'The car ride. I had to pause it.', true), r('priya', 'That sound her mom makes. Never again.', true)] }),
    post('p3', 'g1', 'priya', 'want', 'perfect', 26, { text: 'Saturday at mine? I’ll do popcorn.', in: ['priya', 'leo'], replies: [r('leo', 'Bringing snacks')] }),
    post('p1', 'g1', 'leo', 'pick', 'thing', 50, { text: 'Lights off, phones away.', replies: [r('leo', 'Nothing made today looks this good.'), r('leo', 'So who do we think was human at the end?', true)] }),
    post('p4', 'g1', 'priya', 'watched', 'getout', 98, { rating: 5 }),
    post('p5', 'g2', 'maya', 'watched', 'flea', 3, { rating: 5, text: 'Third time. No regrets.', replies: [r('nina', 'Okay okay, starting it tonight')] }),
    post('p6', 'g2', 'nina', 'watched', 'dune', 20, { rating: 5 }), post('p7', 'g2', 'nina', 'watched', 'jurassic', 20, { rating: 3 }), post('p8', 'g2', 'nina', 'watched', 'little', 21, { rating: 4 }), post('p9', 'g2', 'nina', 'watched', 'bride', 21, { rating: 5 }),
    post('p10', 'g2', 'me', 'watched', 'frieren', 44, { rating: 5 }), post('p11', 'g3', 'nina', 'talk', 'little', 60, {}),
  ],
});

export default function demoBackend() {
  const KEY = 'irec-demo-2';
  let db; try { db = JSON.parse(localStorage.getItem(KEY)); } catch { /* storage is off: keep it in memory */ }
  db ||= fresh();
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch { /* fine */ } };
  const act = (fn) => async (...a) => { const out = fn(...a); save(); return out; };
  const id = () => 'x' + Math.random().toString(36).slice(2, 10);
  const mine = (t) => (r) => r.user === 'me' && r.title.id === (t.id || t);

  const myPost = (p) => p.by === 'me' && p.kind === 'watched', group = (gid) => db.groups.find((g) => g.id === gid), postBy = (pid) => db.posts.find((p) => p.id === pid);
  const add1 = (gid, kind, t, more) => { const p = { id: id(), group: gid, by: 'me', kind, title: t, at: Date.now(), rating: null, text: '', spoiler: false, in: kind === 'want' ? ['me'] : [], replies: [], ...more }; db.posts.push(p); return p; };
  // What you watch goes on every wall it fits, unless you kept it off. Rating again only updates the stars.
  const stars = (t, rating) => db.posts.filter((p) => myPost(p) && p.title.id === t.id).forEach((p) => { p.rating = rating; });
  const toWalls = (t, rating) => {
    if (db.offWall.includes(t.id)) return;
    for (const g of db.groups) if (g.members.includes('me') && matches(g.show, t) && !db.posts.some((p) => p.group === g.id && myPost(p) && p.title.id === t.id)) add1(g.id, 'watched', t, { rating });
  };
  const nextTurn = (g) => { g.turn = g.members[(g.members.indexOf(g.turn) + 1) % g.members.length]; };

  return {
    demo: true,
    createGroup: act((name, show, to) => { const g = { id: id(), name: name.trim(), owner: 'me', show, members: ['me'], invited: to, pick: null, turn: 'me' }; db.groups.unshift(g); return g.id; }),
    joinGroup: act((gid) => { const g = group(gid); g.invited = g.invited.filter((x) => x !== 'me'); g.members.push('me'); }),
    declineGroup: act((gid) => { const g = group(gid); g.invited = g.invited.filter((x) => x !== 'me'); }),
    leaveGroup: act((gid) => { const g = group(gid); if (g.owner === 'me') { db.groups = db.groups.filter((x) => x !== g); db.posts = db.posts.filter((p) => p.group !== gid); } else { if (g.turn === 'me') nextTurn(g); g.members = g.members.filter((x) => x !== 'me'); db.posts = db.posts.filter((p) => !(p.group === gid && p.by === 'me')); } }),
    inviteToGroup: act((gid, to) => { group(gid).invited.push(...to); }),
    removeFromGroup: act((gid, u) => { const g = group(gid); if (g.turn === u) nextTurn(g); if (g.members.includes(u)) { db.posts = db.posts.filter((p) => !(p.group === gid && p.by === u)); db.posts.filter((p) => p.group === gid).forEach((p) => { p.replies = p.replies.filter((x) => x.by !== u); p.in = p.in.filter((x) => x !== u); }); } g.members = g.members.filter((x) => x !== u); g.invited = g.invited.filter((x) => x !== u); }),
    setGroupShow: act((gid, show) => { group(gid).show = show; }),
    readGroup: act((gid) => { db.read.push(gid); }),
    post: act((gids, kind, t, text, spoiler) => {
      const rating = kind === 'watched' ? db.watched.find(mine(t))?.rating ?? null : null;
      for (const gid of gids) { const had = kind === 'watched' && db.posts.find((p) => p.group === gid && myPost(p) && p.title.id === t.id); if (had) Object.assign(had, { text: text.trim(), spoiler }); else add1(gid, kind, t, { text: text.trim(), spoiler, rating }); }
    }),
    deletePost: act((pid) => { db.posts = db.posts.filter((p) => p.id !== pid); }),
    reply: act((pid, text, spoiler) => { postBy(pid).replies.push({ id: id(), by: 'me', text: text.trim(), spoiler }); }),
    deleteReply: act((pid, rid) => { const p = postBy(pid); p.replies = p.replies.filter((x) => x.id !== rid); }),
    setIn: act((pid, on) => { const p = postBy(pid); p.in = p.in.filter((x) => x !== 'me'); if (on) p.in.push('me'); }),
    setPick: act((gid, t) => { const g = group(gid); g.pick = add1(gid, 'pick', t).id; nextTurn(g); }),
    skipTurn: act((gid) => nextTurn(group(gid))),
    setComment: act((t, text, spoiler) => { db.posts.filter((p) => myPost(p) && p.title.id === t.id).forEach((p) => Object.assign(p, { text: text.trim(), spoiler: spoiler && !!text.trim() })); }),
    // Keeping something off takes it down but remembers the posts, so changing your mind loses nothing.
    setOffWall: act((t, off) => {
      db.offWall = db.offWall.filter((x) => x !== t.id); db.kept ||= {};
      if (off) { db.offWall.push(t.id); db.kept[t.id] = db.posts.filter((p) => myPost(p) && p.title.id === t.id); db.posts = db.posts.filter((p) => !(myPost(p) && p.title.id === t.id)); }
      else { db.posts.push(...(db.kept[t.id] || [])); delete db.kept[t.id]; toWalls(t, db.watched.find(mine(t))?.rating ?? null); }
    }),

    onAuth(tell) { tell('me'); return () => {}; },
    signOut: act(() => { db = fresh(); }), deleteAccount: act(() => { db = fresh(); }), reset: act(() => { db = fresh(); }),
    createProfile: act((name, username) => { db.me = { id: 'me', name: name.trim(), username }; }),

    // Follows the same privacy rules the real database enforces.
    async load() {
      const near = new Set(['me', ...db.friends]), groups = db.groups.filter((g) => g.members.includes('me')), invites = db.groups.filter((g) => g.invited.includes('me'));
      const known = [...near, ...db.incoming, ...db.outgoing, ...[...groups, ...invites].flatMap((g) => [...g.members, ...g.invited])];
      const people = Object.fromEntries(known.filter((p) => p !== 'me').map((p) => [p, db.people[p]]));
      if (db.me) people.me = db.me;
      const saw = (u, t) => db.watched.some((x) => x.user === u && x.title.id === t.id), latest = (g) => Math.max(0, ...db.posts.filter((p) => p.group === g.id && p.by !== 'me').map((p) => p.at));
      const mineGroups = groups.map((g) => { const p = db.posts.find((x) => x.id === g.pick); return { ...g, unread: !db.read.includes(g.id) && latest(g) > 0, canPick: !p || Date.now() - p.at > 7 * 864e5 || g.members.every((m) => saw(m, p.title)) }; });
      return structuredClone({ ...db, groups: mineGroups, groupInvites: invites, posts: db.posts.filter((p) => groups.some((g) => g.id === p.group)).sort((a, b) => b.at - a.at).map((p) => ({ ...p, seen: db.groups.find((g) => g.id === p.group).members.filter((m) => saw(m, p.title)).length })), people, watched: db.watched.filter((r) => near.has(r.user)), want: db.want.filter((r) => near.has(r.user)), lists: db.lists.filter((l) => near.has(l.owner)),
        suggestions: db.suggestions.filter((s) => s.from === 'me' || s.to === 'me' || (!s.private && near.has(s.from))) });
    },
    setWatched: act((t, rating) => {
      const had = db.watched.find(mine(t));
      if (had) had.rating = rating; else db.watched.unshift({ user: 'me', title: t, rating });
      db.want = db.want.filter((r) => !mine(t)(r));
      if (had) stars(t, rating); else toWalls(t, rating);
    }),
    unwatch: act((tid) => { db.watched = db.watched.filter((r) => !mine(tid)(r)); db.posts = db.posts.filter((p) => !(myPost(p) && p.title.id === tid)); }),
    setWant: act((t, on) => { db.want = db.want.filter((r) => !mine(t)(r)); if (on) db.want.unshift({ user: 'me', title: t }); }),
    createList: act((name) => { const l = { id: id(), owner: 'me', name: name.trim(), items: [] }; db.lists.unshift(l); return l.id; }),
    renameList: act((lid, name) => { db.lists.find((l) => l.id === lid).name = name.trim(); }),
    deleteList: act((lid) => { db.lists = db.lists.filter((l) => l.id !== lid); }),
    setListItem: act((lid, t, on) => { const l = db.lists.find((x) => x.id === lid); l.items = l.items.filter((x) => x.id !== t.id); if (on) l.items.push(t); }),
    suggest: act((t, to, note, priv) => {
      db.suggestions = db.suggestions.filter((s) => !(s.from === 'me' && s.title.id === t.id && to.includes(s.to)));
      db.suggestions.unshift(...to.map((f) => ({ id: id(), from: 'me', to: f, title: t, note: note.trim(), private: priv })));
    }),
    unsuggest: act((sid) => { db.suggestions = db.suggestions.filter((s) => s.id !== sid); }),
    dismiss: act((sid, on) => { db.dismissed = db.dismissed.filter((x) => x !== sid); if (on) db.dismissed.push(sid); }),
    requestFriend: act((name) => {
      const p = Object.values(db.people).find((x) => x.username === name.trim().replace(/^@/, '').toLowerCase());
      if (!p) throw new Error('No one on iREC has that username. In this demo, try “sam”.');
      if (db.friends.includes(p.id)) return 'already';
      if (db.incoming.includes(p.id)) { db.incoming = []; db.friends.push(p.id); return 'accepted'; }
      if (!db.outgoing.includes(p.id)) db.outgoing.push(p.id);
      return 'sent';
    }),
    acceptFriend: act((p) => { db.incoming = db.incoming.filter((x) => x !== p); db.friends.push(p); }),
    removeFriend: act((p) => { for (const k of ['friends', 'incoming', 'outgoing']) db[k] = db[k].filter((x) => x !== p); }),
    createInvite: async () => 'demo',
    peekInvite: async () => ({ name: 'Maya', title: T.flea.t, note: 'Two short seasons. Trust me.', rating: 5 }),
    // Joining in the demo starts you over as a brand-new person whose only friend is Maya.
    startOver: act(() => { const f = fresh(); db = { ...f, me: null, friends: [], incoming: [], groups: [], posts: [], watched: f.watched.filter((r) => r.user !== 'me'), want: f.want.filter((r) => r.user !== 'me'), lists: f.lists.filter((l) => l.owner !== 'me'), suggestions: f.suggestions.filter((s) => s.from !== 'me' && s.to !== 'me') }; }),
    acceptInvite: act(() => { if (!db.friends.includes('maya')) { db.friends.push('maya'); db.suggestions.unshift({ id: id(), from: 'maya', to: 'me', title: T.flea.t, note: 'Two short seasons. Trust me.', private: false }); } return 'maya'; }),

    search: async (q) => Object.values(T).map((x) => x.t).filter((t) => t.name.toLowerCase().includes(q.trim().toLowerCase())),
    popular: async () => Object.values(T).map((x) => x.t),
    about: async (tid) => { const k = Object.keys(T).find((x) => T[x].t.id === tid); return { text: ABOUT[k] || '', trailer: 'demo' }; },
    where: async (tid) => { const x = Object.values(T).find((y) => y.t.id === tid); return { names: x?.on ? [x.on] : [], rent: true }; },
  };
}

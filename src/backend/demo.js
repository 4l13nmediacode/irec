// Made-up friends and titles, so the app can be tried before any accounts are connected.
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

const w = (user, ...pairs) => pairs.map(([k, rating]) => ({ user, title: T[k].t, rating }));
const fresh = () => ({
  me: { id: 'me', name: 'You', username: 'you' },
  people: { maya: { id: 'maya', name: 'Maya', username: 'maya' }, leo: { id: 'leo', name: 'Leo', username: 'leo' }, priya: { id: 'priya', name: 'Priya', username: 'priya' }, sam: { id: 'sam', name: 'Sam', username: 'sam' } },
  friends: ['maya', 'leo', 'priya'], incoming: ['sam'], outgoing: [],
  watched: [
    ...w('maya', ['flea', 5]), ...w('leo', ['fury', 5]), ...w('priya', ['bear', 5]),
    ...w('me', ['frieren', 5], ['knives', 4], ['cast', 5], ['bear', 4], ['spirit', 5], ['sever', 5], ['jurassic', 4], ['bebop', null], ['paddy', 5], ['fury', 4]),
    ...w('maya', ['spirit', 5], ['paddy', 4], ['parasite', 5], ['bride', 4], ['sever', 3]), ...w('leo', ['death', 4], ['bebop', 5], ['cast', 3], ['dark', 5], ['thing', 5]),
    ...w('priya', ['knives', 4], ['bride', 5], ['frieren', null], ['getout', 5]), ...w('sam', ['jurassic', 5], ['dark', 4]),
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
  dismissed: [],
});

export default function demoBackend() {
  const KEY = 'irec-demo-1';
  let db; try { db = JSON.parse(localStorage.getItem(KEY)); } catch { /* storage is off: keep it in memory */ }
  db ||= fresh();
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch { /* fine */ } };
  const act = (fn) => async (...a) => { const out = fn(...a); save(); return out; };
  const id = () => 'x' + Math.random().toString(36).slice(2, 10);
  const mine = (t) => (r) => r.user === 'me' && r.title.id === (t.id || t);

  return {
    demo: true,
    onAuth(tell) { tell('me'); return () => {}; },
    signOut: act(() => { db = fresh(); }), deleteAccount: act(() => { db = fresh(); }), reset: act(() => { db = fresh(); }),
    createProfile: act((name, username) => { db.me = { id: 'me', name: name.trim(), username }; }),

    // Follows the same privacy rules the real database enforces.
    async load() {
      const near = new Set(['me', ...db.friends]), known = [...near, ...db.incoming, ...db.outgoing];
      const people = Object.fromEntries(known.filter((p) => p !== 'me').map((p) => [p, db.people[p]]));
      if (db.me) people.me = db.me;
      return structuredClone({ ...db, people, watched: db.watched.filter((r) => near.has(r.user)), want: db.want.filter((r) => near.has(r.user)), lists: db.lists.filter((l) => near.has(l.owner)),
        suggestions: db.suggestions.filter((s) => s.from === 'me' || s.to === 'me' || (!s.private && near.has(s.from))) });
    },
    setWatched: act((t, rating) => {
      const had = db.watched.find(mine(t));
      if (had) had.rating = rating; else db.watched.unshift({ user: 'me', title: t, rating });
      db.want = db.want.filter((r) => !mine(t)(r));
    }),
    unwatch: act((tid) => { db.watched = db.watched.filter((r) => !mine(tid)(r)); }),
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
    startOver: act(() => { const f = fresh(); db = { ...f, me: null, friends: [], incoming: [], watched: f.watched.filter((r) => r.user !== 'me'), want: f.want.filter((r) => r.user !== 'me'), lists: f.lists.filter((l) => l.owner !== 'me'), suggestions: f.suggestions.filter((s) => s.from !== 'me' && s.to !== 'me') }; }),
    acceptInvite: act(() => { if (!db.friends.includes('maya')) { db.friends.push('maya'); db.suggestions.unshift({ id: id(), from: 'maya', to: 'me', title: T.flea.t, note: 'Two short seasons. Trust me.', private: false }); } return 'maya'; }),

    search: async (q) => Object.values(T).map((x) => x.t).filter((t) => t.name.toLowerCase().includes(q.trim().toLowerCase())),
    popular: async () => Object.values(T).map((x) => x.t),
    about: async (tid) => { const k = Object.keys(T).find((x) => T[x].t.id === tid); return { text: ABOUT[k] || '', trailer: 'demo' }; },
    where: async (tid) => { const x = Object.values(T).find((y) => y.t.id === tid); return { names: x?.on ? [x.on] : [], rent: true }; },
  };
}

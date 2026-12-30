import { useState } from 'react';
import { useApp, Avatar, Cover, Score, Icon, Where, TitleRow, SureButton, meta, kindOf, count } from './ui.jsx';
import { IslandCard, isIsland } from './island.jsx';
import logo from './logo.png';
import { version } from '../package.json';

const nameOf = (s, id) => (id === s.me.id ? 'you' : s.people[id]?.name || 'a friend');

export function Home() {
  const { api, s, run, openSheet } = useApp();
  const has = (rows, id) => rows.some((r) => r.user === s.me.id && r.title.id === id);
  const inbox = s.suggestions.filter((g) => g.to === s.me.id && s.people[g.from] && !has(s.watched, g.title.id) && !has(s.want, g.title.id) && !s.dismissed.includes(g.id));
  const seen = new Set();
  const recent = s.watched.filter((w) => s.friends.includes(w.user) && !seen.has(w.title.id) && seen.add(w.title.id)).slice(0, 12);
  const open = (t) => () => openSheet({ type: 'title', title: t });
  return (<>
    <img className="phone-logo" src={logo} alt="iREC" />
    <h1>For you</h1>
    <IslandCard />
    <section>
      <h2>Friends think you should watch</h2>
      {inbox.map((g) => (
        <div key={g.id} className="row wrap">
          <button className="row-main" onClick={open(g.title)}><Cover t={g.title} small /><span className="stack"><b>{g.title.name}</b><span className="muted">{meta(g.title)}</span><Where t={g.title} />
            <span>{s.people[g.from].name}{g.note ? `: “${g.note}”` : ' suggested this'}</span>{g.private && <span className="tag"><Icon name="lock" size={14} />Just for you</span>}</span></button>
          <button className="icon-btn" aria-label={`Not for me: ${g.title.name}`} onClick={() => run(() => api.dismiss(g.id, true), `${g.title.name} removed`, () => api.dismiss(g.id, false))}><Icon name="x" size={20} /></button>
          <div className="actions"><button className="btn main" onClick={() => run(() => api.setWant(g.title, true), `${g.title.name} saved to To watch`, () => api.setWant(g.title, false))}>Want to watch</button><button className="btn" onClick={open(g.title)}>I watched it</button></div>
        </div>
      ))}
      {!inbox.length && <p className="empty">All caught up. New suggestions from friends land here.</p>}
    </section>
    <section>
      <h2>Friends just watched</h2>
      {recent.length ? <div className="grid">{recent.map((w) => <Tile key={w.title.id} w={w} line={s.people[w.user].name} onOpen={open(w.title)} />)}</div>
        : s.friends.length ? <p className="empty">Nothing yet. When your friends watch something, it shows up here.</p>
          : <div className="empty"><p>iREC gets good once your friends are here.</p><button className="btn main" onClick={() => openSheet({ type: 'invite' })}>Invite a friend</button></div>}
    </section>
  </>);
}

const Tile = ({ w, line, onOpen }) => (
  <button className="tile" onClick={onOpen} aria-label={`${w.title.name}, ${line}`}><Cover t={w.title} /><b className="tile-name">{w.title.name}</b><span className="inline tight"><Score n={w.rating} /><span className="muted">{line}</span></span></button>
);

export function Friends() {
  const { api, s, run, go, openSheet } = useApp();
  const [name, setName] = useState('');
  const ask = async (e) => {
    e.preventDefault();
    if (!name.trim()) return run(async () => {}, 'Type a username first');
    let r;
    if (await run(async () => { r = await api.requestFriend(name); })) { setName(''); run(async () => {}, { sent: 'Request sent', accepted: 'You’re friends now', already: 'You’re already friends' }[r]); }
  };
  return (<>
    <h1>Friends</h1>
    {s.incoming.map((p) => (
      <div key={p} className="card wrap"><Avatar p={s.people[p]} /><span className="stack"><b>{s.people[p].name}</b><span className="muted">@{s.people[p].username} wants to be friends</span></span>
        <div className="actions"><button className="btn main" onClick={() => run(() => api.acceptFriend(p), `You and ${s.people[p].name} are friends`)}>Accept</button><button className="btn" onClick={() => run(() => api.removeFriend(p), 'Request declined')}>Not now</button></div></div>
    ))}
    {s.friends.length > 0 && <div className="boxes two">{s.friends.map((f) => {
      const last = s.watched.find((w) => w.user === f);
      return <button key={f} className="box" onClick={() => go(`person/${f}`)}><Avatar p={s.people[f]} size={46} /><span className="stack"><b>{s.people[f].name}</b><span className="muted">{last ? `Last watched ${last.title.name}` : 'Nothing watched yet'}</span></span><Score n={last?.rating} /></button>;
    })}</div>}
    <div className="card wrap"><span className="stack"><b>Bring someone in</b><span className="muted">Text them a link. You’ll be friends as soon as they join.</span></span><div className="actions"><button className="btn main" onClick={() => openSheet({ type: 'invite' })}>Make an invite link</button></div></div>
    <form className="stack gap narrow" onSubmit={ask}>
      <label htmlFor="friend"><b>Already on iREC?</b></label>
      <div className="pair ask"><input id="friend" className="field" autoCapitalize="none" autoCorrect="off" value={name} onChange={(e) => setName(e.target.value)} placeholder="Their username" /><button className="btn">Add</button></div>
      <span className="muted">Yours is @{s.me.username}. Neither of you sees the other’s lists until the request is accepted.</span>
    </form>
    {s.outgoing.length > 0 && <section><h2>Waiting for an answer</h2>{s.outgoing.map((p) => <div key={p} className="row"><span className="row-main"><Avatar p={s.people[p]} /><b>{s.people[p].name}</b></span><button className="text-btn" onClick={() => run(() => api.removeFriend(p), 'Request canceled')}>Cancel</button></div>)}</section>}
  </>);
}

const KINDS = ['All', 'Movies', 'Shows', 'Anime'];
const fits = { All: () => true, Movies: (t) => kindOf(t) === 'Movie', Shows: (t) => kindOf(t) === 'Show', Anime: (t) => t.anime };

export function Person({ id, tab = 'watched' }) {
  const { api, s, run, go, openSheet, signOut } = useApp();
  const [kind, setKind] = useState('All');
  const mine = id === s.me.id, p = s.people[id];
  if (!mine && !s.friends.includes(id)) return <div className="locked"><Icon name="lock" size={36} /><h1>{p?.name || 'This page is private'}</h1><p>Watched titles, lists and suggestions are for friends only.</p><button className="btn main" onClick={() => go('friends')}>Go to Friends</button></div>;
  const watched = s.watched.filter((w) => w.user === id), want = s.want.filter((w) => w.user === id), lists = s.lists.filter((l) => l.owner === id).sort((a, b) => isIsland(b) - isIsland(a)), sent = s.suggestions.filter((g) => g.from === id);
  const base = mine ? 'me' : `person/${id}`, open = (t) => () => openSheet({ type: 'title', title: t });
  const shown = watched.filter((w) => fits[kind](w.title));
  const status = (g) => {
    const w = s.watched.find((x) => x.user === g.to && x.title.id === g.title.id), who = g.to === s.me.id ? 'You' : nameOf(s, g.to);
    if (w) return `${who} watched it`;
    return s.want.some((x) => x.user === g.to && x.title.id === g.title.id) ? `${who} want${who === 'You' ? '' : 's'} to watch it` : 'Not watched yet';
  };
  return (<>
    <header className="who"><Avatar p={p} size={64} /><div className="stack"><h1>{mine ? 'You' : p.name}</h1><span className="muted">{mine ? 'Only your friends can see this' : 'You can see this because you’re friends'}</span></div></header>
    <nav className="tabs" aria-label="Lists">{[['watched', 'Watched', watched], ['want', 'To watch', want], ['lists', 'Lists', lists], ['suggested', 'Suggested', sent]].map(([k, label, rows]) => <button key={k} aria-current={tab === k ? 'page' : undefined} onClick={() => go(`${base}/${k}`)}>{label} <span>{rows.length}</span></button>)}</nav>

    {tab === 'watched' && (watched.length ? <>
      <div className="inline">{KINDS.map((k) => <button key={k} className={k === kind ? 'pill on' : 'pill'} aria-pressed={k === kind} onClick={() => setKind(k)}>{k}</button>)}</div>
      {shown.length ? <div className="grid">{shown.map((w) => <Tile key={w.title.id} w={w} line={kindOf(w.title)} onOpen={open(w.title)} />)}</div> : <p className="empty">No {kind.toLowerCase()} here yet.</p>}
    </> : <p className="empty">{mine ? 'Nothing here yet. Tap Add and find something you’ve seen.' : 'Nothing watched yet.'}</p>)}

    {tab === 'want' && (want.length ? <div>{want.map((w) => {
      const by = s.suggestions.find((g) => g.to === id && g.title.id === w.title.id);
      return <TitleRow key={w.title.id} t={w.title} onOpen={open(w.title)} line={<><Where t={w.title} />{by && <span>{by.from === s.me.id ? 'You' : nameOf(s, by.from)} suggested it</span>}</>}>{mine && <button className="btn" onClick={open(w.title)}>I watched it</button>}</TitleRow>;
    })}</div> : <p className="empty">{mine ? 'Nothing saved yet. Tap “Want to watch” on any title.' : 'Nothing saved yet.'}</p>)}

    {tab === 'lists' && <>
      {mine && <div><button className="btn" onClick={() => openSheet({ type: 'newlist' })}>New list</button></div>}
      {lists.length ? <div className="boxes two">{lists.map((l) => <button key={l.id} className="box tall" onClick={() => go(`list/${l.id}`)}><h2>{l.name}</h2><span className="covers">{l.items.slice(0, 5).map((t) => <Cover key={t.id} t={t} small />)}</span><span className="muted">{count(l.items.length, 'title')}</span></button>)}</div>
        : <p className="empty">{mine ? 'No lists yet. Try “5 deserted island movies”.' : 'No lists yet.'}</p>}
    </>}

    {tab === 'suggested' && (sent.length ? <div>{sent.map((g) => (
      <TitleRow key={g.id} t={g.title} onOpen={open(g.title)} line={<><span>To {nameOf(s, g.to)}{g.note && `: “${g.note}”`}</span><span className="muted">{status(g)}</span>{g.private && <span className="tag"><Icon name="lock" size={14} />{g.to === s.me.id ? 'Just for you' : `Only ${nameOf(s, g.to)} can see this`}</span>}</>}>
        <Score n={s.watched.find((x) => x.user === g.to && x.title.id === g.title.id)?.rating} />
        {mine && <button className="icon-btn" aria-label={`Take back ${g.title.name}`} onClick={() => run(() => api.unsuggest(g.id), 'Suggestion taken back', () => api.suggest(g.title, [g.to], g.note, g.private))}><Icon name="x" size={18} /></button>}
      </TitleRow>))}</div> : <p className="empty">{mine ? 'Nothing suggested yet. Open any title and tap Suggest it.' : 'Nothing suggested yet.'}</p>)}

    <footer className="foot">
      {mine ? <>
        {!api.demo && <span className="inline"><button className="text-btn" onClick={signOut}>Sign out</button><SureButton sure="Tap again to delete everything" onSure={() => run(() => api.deleteAccount())}>Delete my account</SureButton></span>}
        <p>Movie and show info comes from TMDB. This product uses the TMDB API but is not endorsed or certified by TMDB. Where-to-watch info comes from JustWatch.</p>
        <p>iREC version {version.replace(/\.0$/, '')}</p>
      </> : <SureButton sure={`Tap again to remove ${p.name}`} onSure={async () => { if (await run(() => api.removeFriend(id), `${p.name} removed`)) go('friends'); }}>Remove friend</SureButton>}
    </footer>
  </>);
}

export function List({ id }) {
  const { api, s, run, go, openSheet } = useApp();
  const l = s.lists.find((x) => x.id === id);
  const [name, setName] = useState(null);
  if (!l) return <div className="locked"><h1>List not found</h1><p>It may have been deleted, or it belongs to someone who isn’t your friend.</p><button className="btn main" onClick={() => go('me/lists')}>Your lists</button></div>;
  const mine = l.owner === s.me.id, owner = s.people[l.owner];
  const rename = async (e) => { e.preventDefault(); if (name.trim() && await run(() => api.renameList(id, name), 'List renamed')) setName(null); };
  return (<>
    <div><button className="text-btn" onClick={() => go(mine ? 'me/lists' : `person/${l.owner}/lists`)}><Icon name="back" size={16} />{mine ? 'Your lists' : `${owner.name}’s lists`}</button></div>
    {name === null ? <header className="stack"><h1>{l.name}</h1><span className="muted">{count(l.items.length, 'title')}{!mine && ` · ${owner.name}’s ratings`}</span></header>
      : <form className="pair ask" onSubmit={rename}><input className="field" autoFocus maxLength={60} value={name} onChange={(e) => setName(e.target.value)} aria-label="List name" /><button className="btn main">Save</button></form>}
    {mine && <div className="inline"><button className="btn main" onClick={() => openSheet({ type: 'search', list: id })}>Add a title</button>{name === null && <button className="btn" onClick={() => setName(l.name)}>Rename</button>}</div>}
    <div>{l.items.map((t, i) => (
      <TitleRow key={t.id} t={t} lead={<span className="num">{i + 1}</span>} onOpen={() => openSheet({ type: 'title', title: t })}>
        <Score n={s.watched.find((w) => w.user === l.owner && w.title.id === t.id)?.rating} />
        {mine && <button className="icon-btn" aria-label={`Remove ${t.name}`} onClick={() => run(() => api.setListItem(id, t, false), `${t.name} removed`, () => api.setListItem(id, t, true))}><Icon name="x" size={18} /></button>}
      </TitleRow>))}</div>
    {!l.items.length && <p className="empty">{mine ? 'This list is empty. Add the first title.' : 'Nothing on this list yet.'}</p>}
    {mine && <footer className="foot"><SureButton sure="Tap again to delete this list" onSure={async () => { if (await run(() => api.deleteList(id), 'List deleted')) go('me/lists'); }}>Delete list</SureButton></footer>}
  </>);
}

import { useEffect, useState } from 'react';
import { useApp, Sheet, SheetTop, Cover, Stars, Score, Avatar, Icon, Where, About, meta, join } from './ui.jsx';
import { NewGroup, GroupInfo, PostTo, WallBox } from './groups.jsx';

export default function Sheets({ sheet }) {
  const Kind = { search: Search, title: Title, addto: AddTo, suggest: Suggest, newlist: NewList, invite: Invite, newgroup: NewGroup, groupinfo: GroupInfo, post: PostTo }[sheet.type];
  return <Sheet label={{ search: 'Find a title', title: sheet.title?.name, addto: 'Add to a list', suggest: 'Suggest to a friend', newlist: 'New list', invite: 'Invite link', newgroup: 'New group', groupinfo: 'Members', post: 'Post to a group' }[sheet.type]}><Kind {...sheet} /></Sheet>;
}

function Search({ list, post, pick }) {
  const { api, s, run, openSheet, closeSheet } = useApp();
  const [q, setQ] = useState('');
  const [found, setFound] = useState(null);
  const [problem, setProblem] = useState('');
  const target = s.lists.find((l) => l.id === list);
  useEffect(() => {
    let live = true; setProblem('');
    if (!q.trim()) { setFound(null); return; }
    const wait = setTimeout(() => api.search(q).then((r) => live && setFound(r)).catch((e) => { if (live) { setProblem(e.message); setFound(null); } }), 300);
    return () => { live = false; clearTimeout(wait); };
  }, [q]);
  const choose = async (t) => {
    if (post) return openSheet({ type: 'post', title: t, group: post });
    if (pick) { if (await run(() => api.setPick(pick, t), `${t.name} is this week’s pick`)) closeSheet(); return; }
    if (!target) return openSheet({ type: 'title', title: t });
    if (target.items.some((x) => x.id === t.id)) return run(async () => {}, `${t.name} is already on this list`);
    if (await run(() => api.setListItem(list, t, true), `${t.name} added`)) closeSheet();
  };
  return (<>
    <SheetTop title={target ? `Add to ${target.name}` : pick ? 'Choose this week’s pick' : post ? 'What do you want to post?' : 'Find a title'} />
    <input className="field" type="search" autoFocus value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search movies, shows and anime" placeholder="Search movies, shows and anime" />
    {problem && <p role="alert">{problem}</p>}
    {found && !found.length && <p>Nothing found for “{q.trim()}”. Check the spelling or try fewer words.</p>}
    <div className="boxes">{found?.map((t) => {
      const mine = s.watched.find((w) => w.user === s.me.id && w.title.id === t.id);
      return <button key={t.id} className="box" onClick={() => choose(t)}><Cover t={t} small width={38} /><span className="stack"><b>{t.name}</b><span className="muted">{meta(t)}</span></span>{mine && (mine.rating ? <Score n={mine.rating} /> : <span className="muted">Watched</span>)}</button>;
    })}</div>
  </>);
}

function Title({ title: t }) {
  const { api, s, run, openSheet } = useApp();
  const mine = s.watched.find((w) => w.user === s.me.id && w.title.id === t.id);
  const wanted = s.want.some((w) => w.user === s.me.id && w.title.id === t.id);
  const notes = s.suggestions.filter((g) => g.to === s.me.id && g.title.id === t.id && s.people[g.from]);
  const friends = s.watched.filter((w) => w.title.id === t.id && s.friends.includes(w.user));
  const rate = (n) => run(() => api.setWatched(t, n), mine ? 'Rating saved' : 'Added to Watched');
  const remove = () => run(() => api.unwatch(t.id), `${t.name} is off your Watched list`, () => api.setWatched(t, mine.rating));
  return (<>
    <div className="title-top"><Cover t={t} small width={76} /><div className="stack"><h2>{t.name}</h2><span className="muted">{meta(t)}</span><Where t={t} /></div><button className="text-btn" onClick={useApp().closeSheet}>Close</button></div>
    {notes.map((g) => <div key={g.id} className="note"><Avatar p={s.people[g.from]} size={32} /><span><b>{s.people[g.from].name}</b>{g.note ? `: “${g.note}”` : ' thinks you should watch this'}</span></div>)}
    <About t={t} lines={mine ? 1 : 3} />
    <div className="panel">
      <b>{mine ? (mine.rating ? 'Your rating' : 'You’ve watched this') : 'Seen it?'}</b>
      <Stars value={mine?.rating} onPick={rate} />
      {mine
        ? <div className="inline">{mine.rating && <button className="text-btn" onClick={() => run(() => api.setWatched(t, null), 'Stars cleared')}>Clear stars</button>}<button className="text-btn" onClick={remove}>Remove from Watched</button></div>
        : <button className="text-btn" onClick={() => rate(null)}>Watched it, skip the stars</button>}
    </div>
    {mine && s.groups?.length > 0 && <WallBox key={`${mine.rating}${s.offWall.includes(t.id)}`} t={t} />}
    <div className="pair">
      {!mine && <button className="btn" aria-pressed={wanted} onClick={() => run(() => api.setWant(t, !wanted), wanted ? 'Removed from To watch' : 'Saved to To watch')}>{wanted ? '✓ To watch' : 'Want to watch'}</button>}
      <button className="btn" onClick={() => openSheet({ type: 'addto', title: t })}>Add to a list</button>
      {s.groups?.length > 0 && <button className="btn" onClick={() => openSheet({ type: 'post', title: t })}>Post to a group</button>}
      <button className={!mine === !s.groups?.length ? 'btn main wide' : 'btn main'} onClick={() => openSheet({ type: 'suggest', title: t })}>Suggest it</button>
    </div>
    {friends.length > 0 && <div className="stack gap"><b>Friends who’ve seen it</b><div className="inline">{friends.map((w) => <span key={w.user} className="person"><Avatar p={s.people[w.user]} size={32} />{s.people[w.user].name} <Score n={w.rating} /></span>)}</div></div>}
  </>);
}

function AddTo({ title: t }) {
  const { api, s, run, openSheet, closeSheet } = useApp();
  const lists = s.lists.filter((l) => l.owner === s.me.id);
  return (<>
    <SheetTop back={{ label: t.name, sheet: { type: 'title', title: t } }} />
    <h2>Add to a list</h2>
    {!lists.length && <p>You don’t have any lists yet. Make your first one.</p>}
    <div className="boxes">{lists.map((l) => {
      const has = l.items.some((x) => x.id === t.id);
      return <button key={l.id} className="box" aria-pressed={has} onClick={() => run(() => api.setListItem(l.id, t, !has))}><span className="stack"><b>{l.name}</b></span><span className="muted">{has ? '✓ Added' : 'Add'}</span></button>;
    })}</div>
    <button className="btn" onClick={() => openSheet({ type: 'newlist', title: t })}>New list</button>
    <button className="btn main" onClick={closeSheet}>Done</button>
  </>);
}

function NewList({ title: t }) {
  const { api, run, go, closeSheet } = useApp();
  const [name, setName] = useState('');
  const create = async (e) => {
    e.preventDefault();
    if (!name.trim()) return run(async () => {}, 'Give your list a name first');
    let id;
    const ok = await run(async () => { id = await api.createList(name); if (t) await api.setListItem(id, t, true); });
    if (ok) { closeSheet(); go(`list/${id}`); }
  };
  return (
    <form className="stack gap" onSubmit={create}>
      <SheetTop title="Name your list" />
      <input className="field" autoFocus maxLength={60} value={name} onChange={(e) => setName(e.target.value)} aria-label="List name" placeholder="5 deserted island movies" />
      <div className="inline">{['3 to watch when bored', 'Anime for beginners', 'Shows I’d rewatch forever'].map((x) => <button key={x} type="button" className="pill" onClick={() => setName(x)}>{x}</button>)}</div>
      <button className="btn main">Create list</button>
    </form>
  );
}

function Suggest({ title: t }) {
  const { api, s, run, openSheet, closeSheet } = useApp();
  const [to, setTo] = useState([]);
  const [note, setNote] = useState('');
  const [priv, setPriv] = useState(false);
  const names = join(to.map((f) => s.people[f].name));
  const info = (f) => {
    const w = s.watched.find((x) => x.user === f && x.title.id === t.id);
    if (w) return w.rating ? `Already watched it, gave it ${w.rating}` : 'Already watched it';
    if (s.suggestions.some((x) => x.from === s.me.id && x.to === f && x.title.id === t.id)) return 'You already suggested this';
    return s.want.some((x) => x.user === f && x.title.id === t.id) ? 'Wants to watch it' : 'Hasn’t watched it';
  };
  const send = async () => {
    if (!to.length) return run(async () => {}, 'Pick at least one friend');
    if (await run(() => api.suggest(t, to, note, priv), `Suggested to ${names}`)) closeSheet();
  };
  return (<>
    <SheetTop back={{ label: t.name, sheet: { type: 'title', title: t } }} />
    <h2>Who should watch this?</h2>
    {!s.friends.length && <p>You haven’t added any friends yet. Send someone a link and this will be the first thing they see.</p>}
    <div className="boxes">{s.friends.map((f) => {
      const on = to.includes(f);
      return <button key={f} className={on ? 'box on' : 'box'} aria-pressed={on} onClick={() => setTo(on ? to.filter((x) => x !== f) : [...to, f])}><Avatar p={s.people[f]} /><span className="stack"><b>{s.people[f].name}</b><span className="muted">{info(f)}</span></span>{on && <Icon name="check" size={18} />}</button>;
    })}</div>
    <label className="stack"><b>Why? (optional)</b><input className="field" maxLength={280} value={note} onChange={(e) => setNote(e.target.value)} placeholder="You’ll love the ending" /></label>
    {s.friends.length > 0 && <>
      <button className="box" role="switch" aria-checked={priv} onClick={() => setPriv(!priv)}><span className="stack"><b>Keep it private</b><span className="muted">{priv ? `Only ${names || 'the friend you pick'} will see this` : 'Off: all your friends can see this suggestion'}</span></span><span className={priv ? 'switch on' : 'switch'}><i /></span></button>
      <button className="btn main" onClick={send}>{to.length ? `Send to ${names}` : 'Pick a friend'}</button>
    </>}
    <button className={s.friends.length ? 'text-btn center' : 'btn main'} onClick={() => openSheet({ type: 'invite', title: t, note })}>{s.friends.length ? 'Friend not on iREC? Make a link' : 'Make a link'}</button>
  </>);
}

function Invite({ title: t, note }) {
  const { api, s, say } = useApp();
  const [link, setLink] = useState('');
  const [problem, setProblem] = useState('');
  useEffect(() => { api.createInvite(t, note).then((c) => setLink(`${location.origin}${location.pathname}#/invite/${c}`)).catch((e) => setProblem(e.message)); }, []);
  const text = t ? `${s.me.name} thinks you should watch ${t.name}` : `${s.me.name} wants to swap movie picks with you on iREC`;
  const copy = async () => { try { await navigator.clipboard.writeText(link); say('Link copied. Paste it in a text.'); } catch { say('Press and hold the link to copy it'); } };
  return (<>
    <SheetTop title="Invite link" />
    <p>{t ? `They’ll see your pick, ${t.name}, before they sign up.` : 'Text this to friends and family.'} Anyone who opens it can become your friend, so only send it to people you know. It works for 14 days.</p>
    {problem ? <p role="alert">{problem}</p> : <input className="field" readOnly value={link || 'Making your link…'} aria-label="Invite link" onFocus={(e) => e.target.select()} />}
    {api.demo && <p className="muted">This is the demo, so this link is only an example.</p>}
    <button className="btn main" disabled={!link} onClick={copy}>Copy link</button>
    {navigator.share && !api.demo && <button className="btn" disabled={!link} onClick={() => navigator.share({ text, url: link }).catch(() => {})}>Share…</button>}
  </>);
}

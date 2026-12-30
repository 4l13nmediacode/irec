// Watch groups: the list of groups, one group's wall, and the panels that go with them.
import { Fragment, useEffect, useState } from 'react';
import { useApp, SheetTop, Cover, Score, Avatar, Icon, SureButton, meta, count, join } from './ui.jsx';
import { matches } from './match.js';

export const GENRES = ['Action', 'Anime', 'Comedy', 'Crime', 'Documentary', 'Drama', 'Family', 'Fantasy', 'Horror', 'Romance', 'Sci-Fi', 'Thriller'];
const MOVIES_ONLY = ['Horror', 'Romance', 'Thriller'];   // the movie database has no such genre for shows
export const showLabel = (show) => (show === 'all' ? 'Everything we watch' : show === 'shared' ? 'Only what we share' : `${show} only`);

const ago = (at) => {
  const m = Math.max(0, Math.round((Date.now() - at) / 60000));
  return m < 1 ? 'Just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} hr ago` : m < 2880 ? 'Yesterday' : `${Math.round(m / 1440)} days ago`;
};
const useNames = () => { const { s } = useApp(); return (id) => (id === s.me.id ? 'You' : s.people[id]?.name || 'Someone'); };
const People = ({ ids }) => { const { s } = useApp(); return <span className="faces">{ids.slice(0, 5).map((id) => s.people[id] && <Avatar key={id} p={s.people[id]} size={28} />)}</span>; };
const Spoiler = ({ on, set, hint }) => <button type="button" className="toggle" role="switch" aria-checked={on} onClick={() => set(!on)}><span className="stack"><b>Has spoilers</b><span className="muted">{hint || (on ? 'Hidden until people have watched it' : 'Everyone in the group can read it')}</span></span><span className={on ? 'switch on' : 'switch'}><i /></span></button>;

const says = { watched: 'watched', want: 'to watch', pick: 'picked', talk: 'posted' };
const verb = (kind, who) => (kind === 'want' ? (who === 'You' ? 'want to watch' : 'wants to watch') : says[kind]);

export function Groups() {
  const { api, s, run, go, openSheet } = useApp();
  const name = useNames();
  return (<>
    <div className="between"><h1>Groups</h1>{s.groups.length > 0 && <button className="btn main" onClick={() => openSheet({ type: 'newgroup' })}>New group</button>}</div>
    {s.groupInvites.map((g) => (
      <div key={g.id} className="card wrap strong"><Avatar p={s.people[g.from]} />
        <span className="stack"><b>{name(g.from)} invited you to {g.name}</b><span className="muted">{showLabel(g.show)}. With {join(g.members.map(name))}.</span>
          <span className="muted">{g.show === 'shared' ? 'They’ll see only what you post there.' : `From now on, they’ll see ${g.show === 'all' ? 'what' : `the ${g.show.toLowerCase()} titles`} you watch, even members who aren’t your friends.`}</span></span>
        <div className="actions"><button className="btn main" onClick={async () => { if (await run(() => api.joinGroup(g.id), `You joined ${g.name}`)) go(`group/${g.id}`); }}>Join</button><button className="btn" onClick={() => run(() => api.declineGroup(g.id), 'Invite declined')}>Not now</button></div></div>
    ))}
    {s.groups.length ? <div className="boxes two">{s.groups.map((g) => {
      const last = s.posts.find((p) => p.group === g.id);
      return (
        <button key={g.id} className="box tall" onClick={() => go(`group/${g.id}`)}>
          <span className="between full"><h2>{g.name}</h2>{g.unread && <span className="new">New</span>}</span>
          <span className="muted">{showLabel(g.show)}</span>
          <span className="between full"><People ids={g.members} /><span className="muted right">{g.turn === s.me.id && g.canPick ? 'Your turn to pick' : last ? `${name(last.by)} ${verb(last.kind, name(last.by))} ${last.title.name}` : 'No posts yet'}</span></span>
        </button>);
    })}</div> : <div className="empty"><p>Start one for horror nights, your siblings, your cousins, or anyone you watch things with.</p><button className="btn main" onClick={() => openSheet({ type: 'newgroup' })}>Start a group</button></div>}
  </>);
}

export function Group({ id }) {
  const { api, s, run, go, openSheet } = useApp();
  const name = useNames();
  const g = s.groups.find((x) => x.id === id);
  useEffect(() => { if (g?.unread) run(() => api.readGroup(id)); }, [id, g?.unread]);
  if (!g) return <div className="locked"><Icon name="lock" size={36} /><h1>Group not found</h1><p>It may have been deleted, or you’re not in it.</p><button className="btn main" onClick={() => go('groups')}>Your groups</button></div>;
  const posts = s.posts.filter((p) => p.group === id && p.id !== g.pick), pick = s.posts.find((p) => p.id === g.pick);
  return (<>
    <div><button className="text-btn" onClick={() => go('groups')}><Icon name="back" size={16} />Groups</button></div>
    <header className="stack gap"><div className="stack"><h1>{g.name}</h1><span className="muted">{showLabel(g.show)}</span></div>
      <div className="inline"><button className="btn main" onClick={() => openSheet({ type: 'search', post: id })}>Post something</button><button className="btn members" onClick={() => openSheet({ type: 'groupinfo', id })}><People ids={g.members} />{count(g.members.length, 'member')}</button></div></header>
    <PickCard g={g} pick={pick} name={name} />
    <div className="wall-posts">{bundle(posts).map((x) => (x.posts ? <Bundle key={x.posts[0].id} posts={x.posts} name={name} /> : <Post key={x.id} p={x} g={g} />))}</div>
    {!posts.length && <p className="empty">{g.show === 'shared' ? 'Nothing here yet. Tap Post something to share the first title.' : `Nothing here yet. When someone watches ${g.show === 'all' ? 'something' : `a ${g.show.toLowerCase()} title`}, it shows up by itself.`}</p>}
  </>);
}

// Someone catching up on ratings shouldn't fill the whole wall: three or more in a row become one post.
function bundle(posts) {
  const out = [];
  for (let i = 0; i < posts.length;) {
    let j = i;
    const quiet = (p) => p && p.kind === 'watched' && !p.text && !p.replies.length && p.by === posts[i].by;
    while (quiet(posts[j])) j++;
    if (j - i >= 3) { out.push({ posts: posts.slice(i, j) }); i = j; } else out.push(posts[i++]);
  }
  return out;
}
const Bundle = ({ posts, name }) => {
  const { s, openSheet } = useApp();
  return (
    <article className="post"><div className="post-top"><Avatar p={s.people[posts[0].by]} size={36} /><span className="stack"><span><b>{name(posts[0].by)}</b> watched {count(posts.length, 'title')}</span><span className="muted">{ago(posts[0].at)}</span></span></div>
      <div className="bundle">{posts.map((p) => <button key={p.id} className="tile" aria-label={p.title.name} onClick={() => openSheet({ type: 'title', title: p.title })}><Cover t={p.title} /><Score n={p.rating} /></button>)}</div></article>
  );
};

function PickCard({ g, pick, name }) {
  const { api, s, run, openSheet } = useApp();
  const mine = g.turn === s.me.id;
  return (
    <section className="pick" aria-label="This week’s pick">
      {pick ? <>
        <span className="between"><b>This week’s pick</b><span className="muted">{pick.seen} of {g.members.length} watched it</span></span>
        <Post p={pick} g={g} pinned />
        {!g.canPick && <span className="muted">{mine ? 'You pick' : `${name(g.turn)} picks`} the next one, once everyone’s watched this or the week is up.</span>}
      </> : <b>This week’s pick</b>}
      {g.canPick && (mine
        ? <><p>It’s your turn. What should everyone watch this week?</p><div className="inline"><button className="btn main" onClick={() => openSheet({ type: 'search', pick: g.id })}>Choose a title</button><button className="btn" disabled={g.members.length < 2} onClick={() => run(() => api.skipTurn(g.id), 'Turn skipped')}>Skip my turn</button></div></>
        : <p>{pick ? 'Next up: ' : ''}it’s {name(g.turn)}’s turn to choose.</p>)}
    </section>
  );
}

function Post({ p, g, pinned }) {
  const { api, s, run, openSheet } = useApp();
  const name = useNames();
  const [writing, setWriting] = useState(false);
  const [all, setAll] = useState(false);
  const [text, setText] = useState('');
  const [spoiler, setSpoiler] = useState(true);
  const me = s.me.id, who = name(p.by), seen = s.watched.some((w) => w.user === me && w.title.id === p.title.id);
  const canRead = (x) => !x.spoiler || seen || x.by === me;
  const open = () => openSheet({ type: 'title', title: p.title });
  const replies = p.replies.filter(canRead), hidden = p.replies.length - replies.length, shown = all ? replies : replies.slice(-2);
  const inIt = p.in.includes(me), others = p.in.filter((x) => x !== p.by).sort((a, b) => (b === me) - (a === me));
  const send = async (e) => { e.preventDefault(); if (!text.trim()) return; if (await run(() => api.reply(p.id, text, seen && spoiler))) { setText(''); setAll(true); setWriting(false); } };
  return (
    <article className={pinned ? 'post pinned' : 'post'}>
      <div className="post-top"><Avatar p={s.people[p.by] || { id: p.by, name: '?' }} size={36} />
        <span className="stack"><span><b>{who}</b> {verb(p.kind, who)} <button className="title-link" onClick={open}>{p.title.name}</button> <Score n={p.rating} /></span><span className="muted">{meta(p.title)} · {ago(p.at)}</span>
          {p.text && (canRead(p) ? <span className="post-text">{p.text}</span> : <span className="hidden-note"><Icon name="lock" size={14} />Comment with spoilers. It opens once you’ve watched it.</span>)}</span>
        <button className="post-cover" aria-label={`Open ${p.title.name}`} onClick={open}><Cover t={p.title} small /></button></div>
      {p.kind === 'want' && <div className="inline">{p.by !== me && <button className={inIt ? 'btn on' : 'btn'} aria-pressed={inIt} onClick={() => run(() => api.setIn(p.id, !inIt))}>{inIt ? '✓ I’m in' : 'I’m in'}</button>}<span className="muted">{others.length ? `${join(others.map((x) => name(x)))} ${others.length > 1 || others[0] === me ? 'are' : 'is'} in` : 'Who’s in?'}</span></div>}
      {(replies.length > 0 || hidden > 0) && <div className="replies">
        {replies.length > shown.length && <button className="text-btn" onClick={() => setAll(true)}>Show all {replies.length} replies</button>}
        {shown.map((r) => <div key={r.id} className="reply"><Avatar p={s.people[r.by] || { id: r.by, name: '?' }} size={28} /><span><b>{name(r.by)}</b> {r.text}{r.by === me && r.spoiler && <span className="muted"> · Hidden until they’ve watched it</span>}</span>
          {(r.by === me || g.owner === me) && <button className="icon-btn" aria-label={`Delete reply from ${name(r.by)}`} onClick={() => run(() => api.deleteReply(p.id, r.id), 'Reply deleted')}><Icon name="x" size={14} /></button>}</div>)}
        {hidden > 0 && <p className="hidden-note"><Icon name="lock" size={14} />{hidden === 1 ? '1 reply has' : `${hidden} replies have`} spoilers. <button className="title-link" onClick={open}>I’ve watched it</button></p>}
      </div>}
      {writing ? <form className="stack gap" onSubmit={send}><input className="field" autoFocus maxLength={500} value={text} onChange={(e) => setText(e.target.value)} aria-label={`Reply about ${p.title.name}`} placeholder="Say something" />
        {seen ? <Spoiler on={spoiler} set={setSpoiler} /> : <span className="muted">You haven’t watched it yet, so everyone can read this.</span>}
        <div className="inline"><button className="btn main">Reply</button><button type="button" className="text-btn" onClick={() => setWriting(false)}>Cancel</button></div></form>
        : <div className="between quiet"><button className="text-btn" onClick={() => setWriting(true)}>Reply</button>{!pinned && (p.by === me || g.owner === me) && <SureButton sure="Tap again to delete" onSure={() => run(() => api.deletePost(p.id), 'Post deleted')}>Delete</SureButton>}</div>}
    </article>
  );
}

// Shown on a title you've watched: which walls it's on, a comment, and a way to keep it off.
export function WallBox({ t }) {
  const { api, s, run } = useApp();
  const mine = s.posts.filter((p) => p.by === s.me.id && p.kind === 'watched' && p.title.id === t.id);
  const off = s.offWall.includes(t.id), fits = s.groups.filter((g) => matches(g.show, t));
  const [text, setText] = useState(mine[0]?.text || '');
  const [spoiler, setSpoiler] = useState(mine[0]?.spoiler || false);
  if (!mine.length && !(off && fits.length)) return null;
  if (off) return <div className="wallbox"><span className="muted">Kept off your groups</span><button className="text-btn" onClick={() => run(() => api.setOffWall(t, false), 'Back on your groups')}>Share it</button></div>;
  const names = join(mine.map((p) => s.groups.find((g) => g.id === p.group)?.name).filter(Boolean));
  return (
    <form className="stack gap" onSubmit={(e) => { e.preventDefault(); run(() => api.setComment(t, text, spoiler), text.trim() ? 'Comment posted' : 'Comment removed'); }}>
      <span><b>On the wall in {names}</b></span>
      <div className="pair ask"><input className="field" maxLength={500} value={text} onChange={(e) => setText(e.target.value)} aria-label="Comment for your groups" placeholder="What did you think?" /><button className="btn">Post</button></div>
      {text.trim() && <Spoiler on={spoiler} set={setSpoiler} />}
      <button type="button" className="text-btn" onClick={() => run(() => api.setOffWall(t, true), 'Kept off your groups', () => api.setOffWall(t, false))}>Keep this off my groups</button>
    </form>
  );
}

// ---------- panels ----------
const ShowPicker = ({ show, setShow }) => {
  const genre = GENRES.includes(show);
  const opts = [['all', 'Everything', 'Best for siblings, cousins and friends'], ['genre', 'One genre', 'Like horror, comedy or anime'], ['shared', 'Only what we share', 'Nothing posts by itself. Best for themes like books to movies']];
  return (<div className="boxes" role="radiogroup" aria-label="What shows up on the wall">
    {opts.map(([k, a, b]) => { const on = k === 'genre' ? genre : show === k; return <Fragment key={k}><button type="button" role="radio" aria-checked={on} className={on ? 'box on' : 'box'} onClick={() => setShow(k === 'genre' ? (genre ? show : 'Horror') : k)}><span className="stack"><b>{a}</b><span className="muted">{b}</span></span>{on && <Icon name="check" size={18} />}</button>
      {k === 'genre' && genre && <div className="stack genres"><div className="inline">{GENRES.map((x) => <button type="button" key={x} className={x === show ? 'pill on' : 'pill'} aria-pressed={x === show} onClick={() => setShow(x)}>{x}</button>)}</div>
        {MOVIES_ONLY.includes(show) && <span className="muted">{show} movies post by themselves. For shows, use Post something.</span>}</div>}</Fragment>; })}
  </div>);
};
const FriendPicker = ({ ids, to, setTo }) => { const { s } = useApp(); return <div className="boxes">{ids.map((f) => { const on = to.includes(f); return <button type="button" key={f} className={on ? 'box on' : 'box'} aria-pressed={on} onClick={() => setTo(on ? to.filter((x) => x !== f) : [...to, f])}><Avatar p={s.people[f]} /><span className="stack"><b>{s.people[f].name}</b></span>{on && <Icon name="check" size={18} />}</button>; })}</div>; };

export function NewGroup() {
  const { api, s, run, go, closeSheet } = useApp();
  const [name, setName] = useState(''); const [show, setShow] = useState('all'); const [to, setTo] = useState([]);
  const create = async (e) => {
    e.preventDefault();
    if (!name.trim()) return run(async () => {}, 'Give your group a name first');
    let id; if (await run(async () => { id = await api.createGroup(name, show, to); }, to.length ? `Invited ${join(to.map((f) => s.people[f].name))}` : `${name.trim()} is ready`)) { closeSheet(); go(`group/${id}`); }
  };
  return (
    <form className="stack gap" onSubmit={create}>
      <SheetTop title="New group" />
      <label className="stack"><b>Name</b><input className="field" autoFocus maxLength={40} value={name} onChange={(e) => setName(e.target.value)} placeholder="Horror night" /></label>
      <b>What shows up on the wall?</b><ShowPicker show={show} setShow={setShow} />
      {s.friends.length > 0 ? <><b>Who’s in?</b><FriendPicker ids={s.friends} to={to} setTo={setTo} /></> : <p className="muted">Add some friends first, then you can invite them here.</p>}
      <button className="btn main">{to.length ? `Create and invite ${join(to.map((f) => s.people[f].name))}` : 'Create group'}</button>
    </form>
  );
}

export function GroupInfo({ id }) {
  const { api, s, run, go, closeSheet } = useApp();
  const name = useNames();
  const [to, setTo] = useState([]);
  const g = s.groups.find((x) => x.id === id);
  if (!g) return <SheetTop title="Group" />;
  const own = g.owner === s.me.id, more = s.friends.filter((f) => !g.members.includes(f) && !g.invited.includes(f));
  const leave = async () => { if (await run(() => api.leaveGroup(id, own), own ? `${g.name} deleted` : `You left ${g.name}`)) { closeSheet(); go('groups'); } };
  return (<>
    <SheetTop title="Members" />
    <div>{g.members.map((f) => <div key={f} className="row"><span className="row-main"><Avatar p={s.people[f]} /><span className="stack"><b>{name(f)}</b><span className="muted">{f === g.owner ? 'Started the group' : f === s.me.id ? 'Member' : s.friends.includes(f) ? 'Your friend' : 'Not on your friends list'}</span></span></span>{own && f !== s.me.id && <SureButton sure="Tap again" onSure={() => run(() => api.removeFromGroup(id, f), `${name(f)} removed`)}>Remove</SureButton>}</div>)}
      {g.invited.map((f) => <div key={f} className="row"><span className="row-main"><Avatar p={s.people[f] || { id: f, name: '?' }} /><span className="stack"><b>{name(f)}</b><span className="muted">Invited, hasn’t answered yet</span></span></span>{own && <button className="text-btn" onClick={() => run(() => api.removeFromGroup(id, f), 'Invite canceled')}>Cancel</button>}</div>)}</div>
    {more.length > 0 && <><b>Invite friends</b><FriendPicker ids={more} to={to} setTo={setTo} />{to.length > 0 && <button className="btn main" onClick={async () => { if (await run(() => api.inviteToGroup(id, to), 'Invites sent')) setTo([]); }}>Invite {join(to.map((f) => s.people[f].name))}</button>}</>}
    {own && <><b>What shows up on the wall?</b><ShowPicker show={g.show} setShow={(x) => run(() => api.setGroupShow(id, x))} /><span className="muted">Changing this only affects new posts.</span></>}
    <p className="muted">Everyone in the group sees what’s posted here. The rest of your page is still for friends only.</p>
    <SureButton sure={own ? 'Tap again to delete it for everyone' : 'Tap again to leave'} onSure={leave}>{own ? 'Delete group' : 'Leave group'}</SureButton>
  </>);
}

export function PostTo({ title: t, group }) {
  const { api, s, run, go, openSheet, closeSheet } = useApp();
  const seen = s.watched.some((w) => w.user === s.me.id && w.title.id === t.id);
  const [to, setTo] = useState(group ? [group] : s.groups.length === 1 ? [s.groups[0].id] : []);
  const [kind, setKind] = useState(seen ? 'watched' : 'want');
  const [text, setText] = useState(''); const [spoiler, setSpoiler] = useState(false);
  const send = async (e) => {
    e.preventDefault();
    if (!to.length) return run(async () => {}, 'Pick at least one group');
    if (await run(() => api.post(to, kind, t, text, kind === 'watched' && spoiler), 'Posted')) { closeSheet(); if (to.length === 1) go(`group/${to[0]}`); }
  };
  return (
    <form className="stack gap" onSubmit={send}>
      <SheetTop back={{ label: t.name, sheet: { type: 'title', title: t } }} />
      <div className="title-top"><Cover t={t} small /><div className="stack"><h2>{t.name}</h2><span className="muted">{meta(t)}</span></div></div>
      <div className="inline">{[...(seen ? [['watched', 'I watched it']] : []), ['want', 'Who wants to watch?'], ...(seen ? [] : [['talk', 'Just sharing']])].map(([k, l]) => <button type="button" key={k} className={k === kind ? 'pill on' : 'pill'} aria-pressed={k === kind} onClick={() => setKind(k)}>{l}</button>)}</div>
      <input className="field" maxLength={500} value={text} onChange={(e) => setText(e.target.value)} aria-label="Say something (optional)" placeholder={kind === 'want' ? 'Friday at my place?' : 'Say something (optional)'} />
      {kind === 'watched' && text.trim() && <Spoiler on={spoiler} set={setSpoiler} />}
      <b>Post to</b>
      <div className="boxes">{s.groups.map((g) => { const on = to.includes(g.id); return <button type="button" key={g.id} className={on ? 'box on' : 'box'} aria-pressed={on} onClick={() => setTo(on ? to.filter((x) => x !== g.id) : [...to, g.id])}><span className="stack"><b>{g.name}</b><span className="muted">{showLabel(g.show)}</span></span>{on && <Icon name="check" size={18} />}</button>; })}</div>
      <button className="btn main">Post</button>
      {!seen && <button type="button" className="text-btn center" onClick={() => openSheet({ type: 'title', title: t })}>Already watched it? Rate it instead</button>}
    </form>
  );
}

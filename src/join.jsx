// Everything before the app itself: the invite page, signing in, and the first-time setup.
import { useEffect, useState } from 'react';
import { Avatar, Cover, Score, Stars, Icon, useApp, Where, About, count } from './ui.jsx';
import logo from './logo.png';

const Frame = ({ children, foot }) => <div className="join"><div className="join-top"><img src={logo} alt="iREC" /></div><main className="join-body">{children}</main>{foot && <div className="join-foot"><div>{foot}</div></div>}</div>;

export function Landing({ invite, onJoin, onHave }) {
  if (invite === undefined) return <Frame><p className="muted">One second…</p></Frame>;
  if (!invite) return <Frame foot={<button className="btn main" onClick={onHave}>Continue to iREC</button>}><h1>This link has expired</h1><p>Ask your friend to send you a new one.</p></Frame>;
  const { name, title: t, note, rating } = invite;
  return (
    <Frame foot={<><button className="btn main" onClick={onJoin}>Join and see {name}’s lists</button><button className="text-btn center" onClick={onHave}>I already have an account</button></>}>
      <Avatar p={{ id: name, name }} size={48} />
      <h1>{t ? `${name} thinks you should watch ${t.name}` : `${name} wants to swap movie picks with you`}</h1>
      {note && <p className="quote">“{note}”</p>}
      {t ? <Cover t={t} width={116} /> : <p>See what your friends watch, and tell them what to watch next.</p>}
      {t && <div className="inline"><Score n={rating} /><Where t={t} /></div>}
      {t && <About t={t} />}
    </Frame>
  );
}

export function SignIn({ api, start, inviter }) {
  const [joining, setJoining] = useState(start === 'join');
  const [email, setEmail] = useState(''); const [password, setPassword] = useState('');
  const [problem, setProblem] = useState(''); const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setProblem('');
    try { await (joining ? api.signUp : api.signIn)(email.trim(), password); } catch (err) { setProblem(err.message); }
    setBusy(false);
  };
  return (
    <Frame>
      <h1>{joining ? 'Create your account' : 'Welcome back'}</h1>
      {inviter && <p>You and {inviter} will be friends as soon as you’re in.</p>}
      <form className="stack gap form" onSubmit={submit}>
        <label className="stack"><b>Email</b><input className="field" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} /></label>
        <label className="stack"><b>Password</b><input className="field" type="password" required minLength={joining ? 8 : undefined} autoComplete={joining ? 'new-password' : 'current-password'} value={password} onChange={(e) => setPassword(e.target.value)} />{joining && <span className="muted">At least 8 characters</span>}</label>
        {problem && <p role="alert">{problem}</p>}
        <button className="btn main" disabled={busy}>{busy ? 'One second…' : joining ? 'Create account' : 'Sign in'}</button>
        <button type="button" className="text-btn center" onClick={() => { setJoining(!joining); setProblem(''); }}>{joining ? 'I already have an account' : 'I’m new here'}</button>
      </form>
    </Frame>
  );
}

export function MakeProfile({ api, onDone, signOut }) {
  const [name, setName] = useState(''); const [user, setUser] = useState(null);
  const [problem, setProblem] = useState(''); const [busy, setBusy] = useState(false);
  const clean = (x) => x.toLowerCase().normalize('NFD').replace(/[^a-z0-9_]/g, '').slice(0, 20);
  const username = user ?? clean(name);
  const submit = async (e) => {
    e.preventDefault(); setProblem('');
    if (username.length < 3) return setProblem('Pick a username with at least 3 letters or numbers.');
    setBusy(true);
    try { await api.createProfile(name, username); await onDone(); } catch (err) { setProblem(err.message); setBusy(false); }
  };
  return (
    <Frame>
      <h1>What should friends call you?</h1>
      <form className="stack gap form" onSubmit={submit}>
        <label className="stack"><b>Name</b><input className="field" required maxLength={30} autoComplete="given-name" value={name} onChange={(e) => setName(e.target.value)} /></label>
        <label className="stack"><b>Username</b><input className="field" autoCapitalize="none" autoCorrect="off" value={username} onChange={(e) => setUser(clean(e.target.value))} /><span className="muted">Friends can find you with this. You can’t change it later.</span></label>
        {problem && <p role="alert">{problem}</p>}
        <button className="btn main" disabled={busy}>{busy ? 'One second…' : 'Next'}</button>
        {!api.demo && <button type="button" className="text-btn center" onClick={signOut}>Sign out</button>}
      </form>
    </Frame>
  );
}

export function Setup({ onDone }) {
  const { api, s, run, openSheet } = useApp();
  const [wall, setWall] = useState(null);
  const [picked, setPicked] = useState([]);
  const [at, setAt] = useState(-1);
  useEffect(() => { api.popular().then(setWall).catch(() => setWall([])); }, []);
  const t = picked[at];

  if (at === -1) return (
    <Frame foot={<button className="btn main" onClick={() => setAt(0)}>{picked.length ? `Rate ${count(picked.length, 'title')}` : 'Skip for now'}</button>}>
      <h1>What have you seen?</h1><p>Tap everything you’ve watched. Ten is plenty.</p>
      {!wall && <p className="muted">Getting some titles…</p>}
      {wall && !wall.length && <p>Movie search isn’t answering right now. You can add titles later.</p>}
      <div className="grid wall">{wall?.map((x) => { const on = picked.some((y) => y.id === x.id); return <button key={x.id} aria-label={x.name} aria-pressed={on} className={on ? 'tile on' : 'tile'} onClick={() => setPicked(on ? picked.filter((y) => y.id !== x.id) : [...picked, x])}><Cover t={x} />{on && <span className="tick"><Icon name="check" size={18} /></span>}</button>; })}</div>
    </Frame>
  );
  if (t) {
    const rate = async (n) => { if (await run(() => api.setWatched(t, n))) setAt(at + 1); };
    return (
      <Frame>
        <span className="muted">{at + 1} of {picked.length}</span><h1>How was {t.name}?</h1><Cover t={t} width={190} />
        <Stars key={t.id} onPick={rate} size={42} /><button className="text-btn" onClick={() => rate(null)}>Watched it, skip the stars</button>
      </Frame>
    );
  }
  const friends = s.friends.map((f) => s.people[f]);
  return (
    <Frame foot={<><button className="btn main" onClick={() => openSheet({ type: 'invite' })}>Make an invite link</button><button className="btn" onClick={onDone}>Go to iREC</button></>}>
      <div className="inline">{[s.me, ...friends].slice(0, 4).map((p) => <Avatar key={p.id} p={p} size={64} />)}</div>
      <h1>{friends.length ? `You and ${friends[0].name} are friends` : 'You’re in'}</h1><p>iREC gets better with every friend. Who always knows what to watch?</p>
    </Frame>
  );
}

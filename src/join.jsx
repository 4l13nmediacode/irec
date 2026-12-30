// Everything before the app itself: the invite page, signing in, and the first-time setup.
import { useEffect, useState } from 'react';
import { Avatar, Cover, Score, Icon, useApp, Where, About } from './ui.jsx';
import { IslandPicker, saveIsland } from './island.jsx';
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
  const [seen, setSeen] = useState([]);
  const [picks, setPicks] = useState([]);
  const [step, setStep] = useState('seen');
  const [busy, setBusy] = useState(false);
  const [made] = useState({});
  useEffect(() => { api.popular().then(setWall).catch(() => setWall([])); }, []);
  const next = (to) => { setStep(to); scrollTo(0, 0); };

  if (step === 'seen') return (
    <Frame foot={<button className="btn main" onClick={() => next('island')}>{seen.length ? `Next (${seen.length})` : 'Skip for now'}</button>}>
      <h1>What have you seen?</h1><p>Tap everything you’ve watched. Ten is plenty.</p>
      {!wall && <p className="muted">Getting some titles…</p>}
      {wall && !wall.length && <p>Movie search isn’t answering right now. You can add titles later.</p>}
      <div className="grid wall">{wall?.map((x) => { const on = seen.some((y) => y.id === x.id); return <button key={x.id} aria-label={x.name} aria-pressed={on} className={on ? 'tile on' : 'tile'} onClick={() => setSeen(on ? seen.filter((y) => y.id !== x.id) : [...seen, x])}><Cover t={x} />{on && <span className="tick"><Icon name="check" size={18} /></span>}</button>; })}</div>
    </Frame>
  );
  if (step === 'island') {
    // Everything they tapped, plus their picks, goes on Watched. Stars can come later.
    const finish = async (list) => {
      setBusy(true);
      const all = [...list.filter((t) => !seen.some((x) => x.id === t.id)), ...seen];
      const ok = await run(async () => { await Promise.all(all.map((t) => api.setWatched(t, null))); if (list.length) await saveIsland(api, list, made); });
      setBusy(false); if (ok) next('done');
    };
    return (
      <Frame foot={<><button className="btn main" disabled={!picks.length || busy} onClick={() => finish(picks)}>{busy ? 'One second…' : picks.length ? `Save my ${picks.length === 1 ? 'pick' : picks.length}` : 'Pick your first one'}</button><button className="text-btn center" disabled={busy} onClick={() => finish([])}>Skip for now</button></>}>
        <h1>You’re stuck on a desert island.</h1><p>Which 5 are you taking? Movies, shows and anime all count.</p>
        <IslandPicker from={seen} picks={picks} setPicks={setPicks} />
      </Frame>
    );
  }
  const friends = s.friends.map((f) => s.people[f]);
  return (
    <Frame foot={<><button className="btn main" onClick={() => openSheet({ type: 'invite' })}>Make an invite link</button><button className="btn" onClick={onDone}>Go to iREC</button></>}>
      <div className="inline">{[s.me, ...friends].slice(0, 4).map((p) => <Avatar key={p.id} p={p} size={64} />)}</div>
      <h1>{friends.length ? `You and ${friends[0].name} are friends` : 'You’re in'}</h1>
      {picks.length > 0 && <div className="covers">{picks.map((t) => <Cover key={t.id} t={t} small />)}</div>}
      <p>{picks.length ? 'Your desert island picks are on your page. Who do you want to compare with?' : 'iREC gets better with every friend. Who always knows what to watch?'}</p>
    </Frame>
  );
}

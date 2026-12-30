import { StrictMode, useCallback, useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/open-sans/latin-400.css';
import '@fontsource/open-sans/latin-600.css';
import './styles.css';
import logo from './logo.png';
import { Ctx, Icon } from './ui.jsx';
import Sheets from './sheets.jsx';
import { Home, Friends, Person, List } from './pages.jsx';
import { Groups, Group } from './groups.jsx';
import { IslandPage } from './island.jsx';
import { Landing, SignIn, MakeProfile, Setup } from './join.jsx';
import demoBackend from './backend/demo.js';
import supabaseBackend from './backend/supabase.js';

const { VITE_SUPABASE_URL: url, VITE_SUPABASE_KEY: key } = import.meta.env;
const api = url && key ? supabaseBackend(url, key) : demoBackend();

const readRoute = () => location.hash.replace(/^#\/?/, '').split('/').filter(Boolean);
const memory = {   // small notes to ourselves that survive a page reload
  get: (k) => { try { return sessionStorage.getItem(k); } catch { return memory[k] ?? null; } },
  set: (k, v) => { memory[k] = v; try { if (v == null) sessionStorage.removeItem(k); else sessionStorage.setItem(k, v); } catch { /* fine */ } },
};

function App() {
  const [user, setUser] = useState(undefined);      // undefined: still checking, null: signed out
  const [s, setS] = useState(null);
  const [route, setRoute] = useState(readRoute);
  const [sheet, setSheet] = useState(null);
  const [toast, setToast] = useState(null);
  const [problem, setProblem] = useState('');
  const [invite, setInvite] = useState(undefined);
  const [stage, setStage] = useState(() => memory.get('stage'));   // 'join' or 'signin' after the invite page, 'setup' for new people
  const timer = useRef(0), who = useRef(null);
  const code = route[0] === 'invite' ? route[1] : null;

  const go = useCallback((path) => { location.hash = `/${path}`; setSheet(null); scrollTo(0, 0); }, []);
  const changeStage = (v) => { memory.set('stage', v); setStage(v); };
  const say = useCallback((text, undo) => { clearTimeout(timer.current); setToast(text ? { text, undo } : null); timer.current = setTimeout(() => setToast(null), undo ? 6000 : 3000); }, []);
  const reload = useCallback(async () => { const mine = who.current; if (!mine) return null; const next = await api.load(); if (mine === who.current) { setS(next); setProblem(''); } return next; }, []);
  // Do something, refresh, then tell the person how it went. Gives back true if it worked.
  const run = useCallback(async (fn, done, undo) => {
    try { await fn(); await reload(); if (done) say(done, undo && (() => run(undo))); return true; } catch (e) { say(e.message); return false; }
  }, [reload, say]);

  useEffect(() => api.onAuth((id) => { if (id !== who.current) setS(null); who.current = id; setUser(id); }), []);
  useEffect(() => { const f = () => { setRoute(readRoute()); setSheet(null); }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  const refresh = useCallback(() => reload().catch((e) => setProblem(e.message)), [reload]);
  useEffect(() => { if (user) refresh(); }, [user]);
  // See what friends did when you come back to the tab.
  useEffect(() => { const f = () => { if (document.visibilityState === 'visible' && who.current) reload().catch(() => {}); }; document.addEventListener('visibilitychange', f); return () => document.removeEventListener('visibilitychange', f); }, [reload]);
  useEffect(() => { if (!code) return; setInvite(undefined); api.peekInvite(code).then((i) => setInvite(i || null)).catch(() => setInvite(null)); }, [code]);

  const useInvite = async () => { await api.acceptInvite(code); };
  const signOut = async () => { changeStage(null); setSheet(null); await api.signOut(); go(''); };
  // Lives inside the open panel when there is one, because everything behind a panel can't be tapped.
  const toastBox = toast && <div className="toast" role="status" popover="manual" ref={(el) => { if (el && !el.matches(':popover-open')) el.showPopover?.(); }} key={toast.text}>{toast.text}{toast.undo && <button onClick={() => { const u = toast.undo; say(''); u(); }}>Undo</button>}</div>;
  const panel = sheet && s?.me ? sheet : null;
  const ctx = { api, s, run, say, go, openSheet: setSheet, closeSheet: () => setSheet(null), signOut, toast: panel && toastBox };
  const extras = <>{panel ? <Sheets key={panel.type + (panel.title?.id || '')} sheet={panel} /> : toastBox}</>;
  const wrap = (x) => <Ctx.Provider value={ctx}>{x}{extras}</Ctx.Provider>;

  const waiting = wrap(<div className="join"><main className="join-body">{problem ? <><p role="alert">{problem}</p><button className="btn" onClick={refresh}>Try again</button></> : <p className="muted">One second…</p>}</main></div>);
  if (user === undefined || (user && !s)) return waiting;

  // An invite link: show it to everyone first, then finish it once they have a profile.
  if (code && !['join', 'signin', 'setup'].includes(stage)) {
    const signedIn = user && s?.me && !api.demo;
    const join = async () => {
      if (signedIn) { if (await run(useInvite, invite.name && `You and ${invite.name} are friends`)) go(''); return; }
      if (api.demo) await run(() => api.startOver());
      changeStage('join');
    };
    return wrap(<Landing invite={invite} onJoin={join} onHave={() => { if (api.demo || signedIn || !invite) go(''); else changeStage('signin'); }} />);
  }
  if (!user) return wrap(<SignIn key={stage} api={api} start={stage} inviter={code && invite?.name} />);
  if (!s.me) return wrap(<MakeProfile api={api} signOut={signOut} onDone={async () => { let trouble; if (code) await useInvite().catch((e) => { trouble = e.message; }); changeStage('setup'); await reload(); if (trouble) say(trouble); }} />);
  if (stage === 'setup') return wrap(<Setup onDone={() => { changeStage(null); go(''); }} />);
  if (code) return wrap(<FinishInvite accept={async () => { changeStage(null); await run(useInvite, `You and ${invite?.name || 'your friend'} are friends`); go(''); }} />);

  const [page = 'home', a, b] = route;
  const view = page === 'friends' ? <Friends /> : page === 'island' ? <IslandPage /> : page === 'groups' && s.groups ? <Groups /> : page === 'group' && s.groups ? <Group key={a} id={a} /> : page === 'me' ? <Person key="me" id={s.me.id} tab={a} /> : page === 'person' ? <Person key={a} id={a} tab={b} /> : page === 'list' ? <List key={a} id={a} /> : <Home />;
  const ours = page === 'me' || (page === 'list' && s.lists.find((l) => l.id === a)?.owner === s.me.id);
  const nav = (id, label, on, click, dot) => <button className={id === 'add' ? 'add' : ''} aria-current={on ? 'page' : undefined} onClick={click}><span className="nav-icon"><Icon name={id} />{dot && <i role="img" aria-label="Something new" />}</span>{label}</button>;
  return wrap(
    <div className="shell">
      <nav className="bar" aria-label="Main">
        <img src={logo} alt="iREC" />
        {nav('home', 'For you', page === 'home' || page === 'island', () => go(''))}
        {nav('friends', 'Friends', !ours && !['home', 'groups', 'group', 'island'].includes(page), () => go('friends'), s.incoming.length > 0)}
        {nav('add', 'Add', false, () => setSheet({ type: 'search' }))}
        {s.groups && nav('groups', 'Groups', page === 'groups' || page === 'group', () => go('groups'), s.groupInvites.length > 0 || s.groups.some((g) => g.unread))}
        {nav('me', 'Me', ours, () => go('me'))}
      </nav>
      <main className="page">
        {api.demo && <div className="demo"><span>Demo with made-up friends.</span><button className="text-btn" onClick={() => go('invite/demo')}>See what an invited friend sees</button><button className="text-btn" onClick={() => { run(() => api.reset(), 'Demo reset'); go(''); }}>Start over</button></div>}
        {view}
      </main>
    </div>,
  );
}

// Signed in to an existing account from an invite link: accept it once, then carry on.
function FinishInvite({ accept }) {
  const once = useRef(false);
  useEffect(() => { if (!once.current) { once.current = true; accept(); } }, []);
  return <div className="join"><main className="join-body"><p className="muted">One second…</p></main></div>;
}

createRoot(document.getElementById('root')).render(<StrictMode><App /></StrictMode>);

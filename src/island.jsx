// "You're stuck on a desert island. Which 5 are you taking?" Everyone's first list.
import { useEffect, useState } from 'react';
import { useApp, Cover, Icon, meta } from './ui.jsx';

export const isIsland = (l) => /desert(ed)? island/i.test(l.name);
export const islandName = (n) => (n === 5 ? 'My 5 desert island picks' : 'My desert island picks');

// `from` is what they've already said they've seen, so nobody has to start from a blank page.
export function IslandPicker({ from, picks, setPicks }) {
  const { api, say } = useApp();
  const [q, setQ] = useState('');
  const [found, setFound] = useState(null);
  const [more, setMore] = useState([]);
  useEffect(() => { if (from.length < 9) api.popular().then(setMore).catch(() => {}); }, []);
  useEffect(() => {
    let live = true;
    if (!q.trim()) { setFound(null); return; }
    const wait = setTimeout(() => api.search(q).then((r) => live && setFound(r)).catch((e) => live && say(e.message)), 300);
    return () => { live = false; clearTimeout(wait); };
  }, [q]);
  const has = (t) => picks.some((x) => x.id === t.id);
  const tap = (t) => {
    if (has(t)) return setPicks(picks.filter((x) => x.id !== t.id));
    if (picks.length === 5) return say('That’s 5. Take one out to make room.');
    setPicks([...picks, t]); setQ('');
  };
  const shown = found || [...from, ...more.filter((t) => !from.some((x) => x.id === t.id))];
  return (<>
    <div className="slots">{[0, 1, 2, 3, 4].map((i) => (picks[i]
      ? <button key={i} className="slot" aria-label={`Take out ${picks[i].name}`} onClick={() => tap(picks[i])}><Cover t={picks[i]} /><span className="slot-x"><Icon name="x" size={14} /></span></button>
      : <span key={i} className="slot blank" aria-hidden="true">{i + 1}</span>))}</div>
    <input className="field" type="search" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search for something else" placeholder="Search for something else" />
    {found && !found.length && <p>Nothing found for “{q.trim()}”.</p>}
    <div className="grid wall">{shown.map((t) => { const on = has(t); return <button key={t.id} className={on ? 'tile on' : 'tile'} aria-pressed={on} aria-label={`${t.name}, ${meta(t)}`} onClick={() => tap(t)}><Cover t={t} />{on && <span className="tick">{picks.findIndex((x) => x.id === t.id) + 1}</span>}</button>; })}</div>
  </>);
}

// Saves in the order they were picked. `made` remembers a half-saved list, so trying again doesn't make two.
export async function saveIsland(api, picks, made) {
  made.id ||= await api.createList(islandName(picks.length));
  for (const t of picks) await api.setListItem(made.id, t, true);
  return made.id;
}

// The same thing for people who joined before this existed, or skipped it.
export function IslandPage() {
  const { api, s, run, go } = useApp();
  const [picks, setPicks] = useState([]);
  const [made] = useState({});
  const [busy, setBusy] = useState(false);
  const save = async () => { setBusy(true); let id; if (await run(async () => { id = await saveIsland(api, picks, made); }, 'Your list is saved')) go(`list/${id}`); else setBusy(false); };
  return (<>
    <header className="stack gap"><h1>You’re stuck on a desert island.</h1><p>Which 5 are you taking? Movies, shows and anime all count.</p></header>
    <IslandPicker from={s.watched.filter((w) => w.user === s.me.id).sort((a, b) => (b.rating || 0) - (a.rating || 0)).map((w) => w.title)} picks={picks} setPicks={setPicks} />
    <div className="stick"><button className="btn main" disabled={!picks.length || busy} onClick={save}>{picks.length ? `Save my ${picks.length === 1 ? 'pick' : picks.length}` : 'Pick at least one'}</button><button className="btn" onClick={() => go('')}>Not now</button></div>
  </>);
}

// A nudge on For you, until they make one or say no.
export function IslandCard() {
  const { s, go } = useApp();
  const KEY = `irec-island-${s.me.id}`;
  const [no, setNo] = useState(() => { try { return !!localStorage.getItem(KEY); } catch { return false; } });
  if (no || s.lists.some((l) => l.owner === s.me.id && isIsland(l))) return null;
  return (
    <div className="card wrap"><span className="stack"><b>Which 5 are you taking to a desert island?</b><span className="muted">Your friends will see your picks on your page.</span></span>
      <div className="actions"><button className="btn main" onClick={() => go('island')}>Pick my 5</button><button className="btn" onClick={() => { try { localStorage.setItem(KEY, '1'); } catch { /* fine */ } setNo(true); }}>No thanks</button></div></div>
  );
}

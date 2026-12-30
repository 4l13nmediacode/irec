import { createContext, useContext, useEffect, useRef, useState } from 'react';

export const Ctx = createContext(null);
export const useApp = () => useContext(Ctx);

export const kindOf = (t) => (t.anime ? 'Anime' : t.kind === 'movie' ? 'Movie' : 'Show');
export const meta = (t) => [kindOf(t), t.year].filter(Boolean).join(' · ');
export const count = (n, one) => `${n} ${one}${n === 1 ? '' : 's'}`;
export const join = (a) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a.at(-1)}`);

const hash = (s) => [...String(s)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
const TINTS = ['#D3DDD7', '#D3DAE2', '#E3D9DC', '#E3DCD2', '#E0DDCB', '#D9D6E2'];
const COVERS = ['#33424A', '#5B2F2C', '#6E5A55', '#46584F', '#4F5B73', '#4A3B32', '#2F3E57', '#7A5136', '#36453A', '#5E6353', '#4D2E38', '#3C434A'];

export const Avatar = ({ p, size = 40 }) => (
  <span className="avatar" aria-hidden="true" style={{ background: p.id === 'me' ? '#C6CCCA' : TINTS[hash(p.id) % TINTS.length], width: size, height: size, fontSize: size * 0.4 }}>{p.name[0].toUpperCase()}</span>
);

// The real poster when there is one, otherwise a quiet stand-in with the name on it.
export function Cover({ t, small, width }) {
  const [broken, setBroken] = useState(false);
  return (
    <span className={small ? 'cover small' : 'cover'} style={{ background: COVERS[hash(t.id) % COVERS.length], width }}>
      {t.poster && !broken
        ? <img src={`https://image.tmdb.org/t/p/${small ? 'w154' : 'w342'}${t.poster}`} alt="" loading="lazy" onError={() => setBroken(true)} />
        : !small && <span>{t.name}</span>}
    </span>
  );
}

const STAR = 'M12 2.5l2.9 6.1 6.7.9-4.9 4.6 1.2 6.6L12 17.5l-5.9 3.2 1.2-6.6L2.4 9.500l6.700-.9z';
export const Score = ({ n }) => (n ? <span className="score" role="img" aria-label={`${n} out of 5 stars`}><svg width="15" height="15" viewBox="0 0 24 24" aria-hidden="true"><path d={STAR} fill="#A87812" /></svg>{n}</span> : null);
export const Stars = ({ value, onPick, size = 38 }) => (
  <div className="stars" role="group" aria-label="Your rating">
    {[1, 2, 3, 4, 5].map((n) => (
      <button key={n} aria-label={count(n, 'star')} aria-pressed={value === n} onClick={() => onPick(n)}>
        <svg width={size} height={size} viewBox="0 0 24 24" fill={n <= (value || 0) ? '#C48F1B' : '#fff'} stroke="#8F6A12" strokeWidth="1.2" strokeLinejoin="round" aria-hidden="true"><path d={STAR} /></svg>
      </button>
    ))}
  </div>
);

const ICONS = {
  home: 'M3 13l3-9h12l3 9v7H3z M3 13h5l2 3h4l2-3h5', friends: 'M9 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8z M2 20c0-4 3-6 7-6s7 2 7 6 M16 4.500a4 4 0 0 1 0 7 M18 14.500c2.500.8 4 2.500 4 5.500',
  add: 'M12 5v14M5 12h14', me: 'M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8z M4 21c0-5 3.500-7 8-7s8 2 8 7', x: 'M6 6l12 12M18 6L6 18', lock: 'M5 11h14v10H5z M8 11V7a4 4 0 0 1 8 0v4', check: 'M5 13l5 5L20 7', back: 'M15 5l-7 7 7 7',
};
export const Icon = ({ name, size = 22 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={ICONS[name]} /></svg>
);

// Where a title is streaming. Asked once per title, then remembered.
const known = new Map();
export function useWhere(id) {
  const { api } = useApp();
  const [text, setText] = useState(known.get(id) || '');
  useEffect(() => {
    let live = true;
    if (known.has(id)) { setText(known.get(id)); return; }
    api.where(id).then((w) => {
      const s = !w ? '' : w.names.length ? `On ${join(w.names)}` : w.rent ? 'Rent or buy' : 'Not streaming in the US right now';
      known.set(id, s); if (live) setText(s);
    }).catch(() => {});
    return () => { live = false; };
  }, [id]);
  return text;
}
export const Where = ({ t }) => { const w = useWhere(t.id); return w ? <span className="muted">{w}</span> : null; };

export function Sheet({ label, children }) {
  const { closeSheet, toast } = useApp();
  const ref = useRef(null);
  useEffect(() => { const d = ref.current; if (!d.open) d.showModal(); return () => d.close(); }, []);
  return (
    <dialog ref={ref} className="sheet" aria-label={label} onCancel={(e) => { e.preventDefault(); closeSheet(); }} onClick={(e) => { if (e.target === ref.current) closeSheet(); }}>
      <div className="sheet-in">{children}</div>
      {toast}
    </dialog>
  );
}
export const SheetTop = ({ title, back }) => {
  const { closeSheet, openSheet } = useApp();
  return (
    <div className="between">
      {back ? <button className="text-btn" onClick={() => openSheet(back.sheet)}><Icon name="back" size={16} />{back.label}</button> : <h2>{title}</h2>}
      <button className="text-btn" onClick={closeSheet}>Close</button>
    </div>
  );
};

// A button that asks "are you sure?" in place, for things that can't be undone.
export function SureButton({ children, sure, onSure }) {
  const [asking, setAsking] = useState(false);
  return <button className="text-btn danger" onBlur={() => setAsking(false)} onClick={() => (asking ? onSure() : setAsking(true))}>{asking ? sure : children}</button>;
}

export const TitleRow = ({ t, onOpen, lead, line, children }) => (
  <div className="row">
    <button className="row-main" onClick={onOpen}>{lead}<Cover t={t} small /><span className="stack"><b>{t.name}</b><span className="muted">{meta(t)}</span>{line}</span></button>
    {children}
  </div>
);

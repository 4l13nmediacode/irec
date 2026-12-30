// Movie search. Runs on the server so the TMDB token never reaches anyone's browser.
const TMDB = 'https://api.themoviedb.org/3';

// TMDB numbers its genres, and shows use a few different ones. These are the ones groups can follow.
const GENRES = { 28: ['Action'], 10759: ['Action'], 35: ['Comedy'], 80: ['Crime'], 99: ['Documentary'], 18: ['Drama'], 10751: ['Family'], 10762: ['Family'], 14: ['Fantasy'], 27: ['Horror'], 10749: ['Romance'], 878: ['Sci-Fi'], 10765: ['Sci-Fi', 'Fantasy'], 53: ['Thriller'] };
const genres = (ids) => [...new Set((ids || []).flatMap((id) => GENRES[id] || []))];

export const toTitle = (r, kind) => {
  const name = kind === 'movie' ? r.title : r.name;
  const date = (kind === 'movie' ? r.release_date : r.first_air_date) || '';
  if (!name) return null;
  return {
    id: `${kind === 'movie' ? 'movie' : 'tv'}:${r.id}`,
    kind: kind === 'movie' ? 'movie' : 'show',
    anime: (r.genre_ids || []).includes(16) && r.original_language === 'ja',
    name: name.slice(0, 200),
    year: Number(date.slice(0, 4)) || null,
    poster: r.poster_path || null,
    genres: genres(r.genre_ids),
  };
};

async function tmdb(path, params = {}) {
  const url = `${TMDB}${path}?${new URLSearchParams({ language: 'en-US', include_adult: 'false', ...params })}`;
  const res = await fetch(url, { headers: { Authorization: `Bearer ${process.env.TMDB_TOKEN}`, Accept: 'application/json' } });
  if (!res.ok) throw new Error(`TMDB answered ${res.status}`);
  return res.json();
}

const ops = {
  async search({ q }) {
    const text = String(q || '').trim().slice(0, 100);
    if (!text) return [];
    const { results } = await tmdb('/search/multi', { query: text });
    return results.filter((r) => r.media_type === 'movie' || r.media_type === 'tv').map((r) => toTitle(r, r.media_type)).filter(Boolean).slice(0, 12);
  },
  // Well-known titles for the "What have you seen?" wall.
  async popular() {
    const by = { sort_by: 'vote_count.desc' };
    const [movies, shows, anime] = await Promise.all([
      tmdb('/discover/movie', by), tmdb('/discover/tv', by),
      tmdb('/discover/tv', { ...by, with_genres: '16', with_original_language: 'ja' }),
    ]);
    const m = movies.results.map((r) => toTitle(r, 'movie')), s = shows.results.map((r) => toTitle(r, 'tv')), a = anime.results.map((r) => toTitle(r, 'tv'));
    const mixed = [];
    for (let i = 0; i < 12; i++) mixed.push(m[i], s[i], ...(i < 6 ? [a[i]] : []));
    const seen = new Set();
    return mixed.filter((t) => t && !seen.has(t.id) && seen.add(t.id));
  },
  // The description and the trailer for one title.
  async about({ id }) {
    const m = /^(movie|tv):(\d{1,10})$/.exec(String(id || ''));
    if (!m) return null;
    const d = await tmdb(`/${m[1]}/${m[2]}`, { append_to_response: 'videos', include_video_language: 'en,null' });
    const best = (v) => (v.type === 'Trailer' ? 2 : 0) + (v.official ? 1 : 0);
    const videos = (d.videos?.results || []).filter((v) => v.site === 'YouTube' && ['Trailer', 'Teaser'].includes(v.type) && /^[\w-]{11}$/.test(v.key));
    videos.sort((a, b) => best(b) - best(a));
    return { text: (d.overview || '').trim(), trailer: videos[0]?.key || null, genres: genres((d.genres || []).map((x) => x.id)) };
  },
  async where({ id, region }) {
    const m = /^(movie|tv):(\d{1,10})$/.exec(String(id || ''));
    if (!m) return null;
    const place = /^[A-Z]{2}$/.test(region || '') ? region : 'US';
    const { results } = await tmdb(`/${m[1]}/${m[2]}/watch/providers`);
    const here = results?.[place];
    if (!here) return { names: [], rent: false };
    const names = (list) => [...new Set((list || []).sort((a, b) => a.display_priority - b.display_priority).map((p) => p.provider_name))];
    return { names: names([...(here.flatrate || []), ...(here.free || []), ...(here.ads || [])]).slice(0, 3), rent: !!(here.rent?.length || here.buy?.length) };
  },
};

export default async function handler(req, res) {
  const { op, ...query } = req.query;
  if (req.method !== 'GET' || !Object.hasOwn(ops, op)) return res.status(400).json({ error: 'Unknown request' });
  if (!process.env.TMDB_TOKEN) return res.status(503).json({ error: 'Movie search isn’t set up yet. Add TMDB_TOKEN in Vercel.' });
  try {
    const data = await ops[op](query);
    // Let Vercel remember answers, so a busy evening doesn't hammer TMDB.
    res.setHeader('Cache-Control', `public, s-maxage=${op === 'search' ? 3600 : 86400}, stale-while-revalidate=86400`);
    return res.status(200).json(data);
  } catch (e) {
    console.error(e);
    return res.status(502).json({ error: 'Movie search isn’t answering right now. Try again in a minute.' });
  }
}

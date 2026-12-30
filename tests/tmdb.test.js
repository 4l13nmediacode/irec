import test from 'node:test';
import assert from 'node:assert/strict';
import handler from '../api/tmdb.js';

const call = async (query, method = 'GET') => {
  const out = { headers: {} };
  const res = { setHeader: (k, v) => { out.headers[k] = v; }, status(c) { out.code = c; return this; }, json(b) { out.body = b; return this; } };
  await handler({ method, query }, res);
  return out;
};
const reply = (body, ok = true) => { const urls = []; globalThis.fetch = async (u, o) => { urls.push([String(u), o]); return { ok, status: ok ? 200 : 500, json: async () => body }; }; return urls; };

test('says so when the token is missing', async () => { delete process.env.TMDB_TOKEN; assert.equal((await call({ op: 'search', q: 'x' })).code, 503); });

test('search keeps movies and shows, drops people, spots anime, hides the token', async () => {
  process.env.TMDB_TOKEN = 'secret';
  const urls = reply({ results: [
    { media_type: 'movie', id: 8358, title: 'Cast Away', release_date: '2000-12-22', poster_path: '/a.jpg', genre_ids: [18], original_language: 'en' },
    { media_type: 'person', id: 31, name: 'Tom Hanks' },
    { media_type: 'tv', id: 209867, name: 'Frieren', first_air_date: '2023-09-29', poster_path: null, genre_ids: [16, 10765], original_language: 'ja' }] });
  const r = await call({ op: 'search', q: 'a & b' });
  assert.deepEqual(r.body, [
    { id: 'movie:8358', kind: 'movie', anime: false, name: 'Cast Away', year: 2000, poster: '/a.jpg', genres: ['Drama'] },
    { id: 'tv:209867', kind: 'show', anime: true, name: 'Frieren', year: 2023, poster: null, genres: ['Sci-Fi', 'Fantasy'] }]);
  assert.match(urls[0][0], /query=a\+%26\+b/);
  assert.equal(urls[0][1].headers.Authorization, 'Bearer secret');
  assert.ok(!JSON.stringify(r).includes('secret'));
});

test('where to watch reads the US by default and refuses odd ids', async () => {
  const urls = reply({ results: { US: { flatrate: [{ provider_name: 'Netflix', display_priority: 1 }], rent: [{}] } } });
  assert.deepEqual((await call({ op: 'where', id: 'tv:1' })).body, { names: ['Netflix'], rent: true });
  assert.deepEqual((await call({ op: 'where', id: 'tv:1', region: 'CA' })).body, { names: [], rent: false });
  const n = urls.length; assert.equal((await call({ op: 'where', id: '../account' })).body, null); assert.equal(urls.length, n);
});

test('popular mixes kinds without repeats', async () => {
  reply({ results: Array.from({ length: 20 }, (_, i) => ({ id: i, title: 'M' + i, name: 'S' + i, genre_ids: [], original_language: 'en' })) });
  const ids = (await call({ op: 'popular' })).body.map((t) => t.id); assert.equal(new Set(ids).size, ids.length); assert.ok(ids.length >= 20);
});

test('refuses unknown requests and hides TMDB errors', async () => {
  assert.equal((await call({ op: 'constructor' })).code, 400); assert.equal((await call({ op: 'search', q: 'x' }, 'POST')).code, 400);
  reply({}, false); const e = console.error; console.error = () => {}; assert.equal((await call({ op: 'search', q: 'x' })).code, 502); console.error = e;
});

test('about gives the description and picks the official YouTube trailer', async () => {
  const v = (key, type, official, site = 'YouTube') => ({ key, type, official, site });
  const urls = reply({ genres: [{ id: 27, name: 'Horror' }], overview: ' A man and a volleyball. ', videos: { results: [v('teaser00001', 'Teaser', true), v('vimeo000001', 'Trailer', true, 'Vimeo'), v('fan00000001', 'Trailer', false), v('"><script>x', 'Trailer', true), v('official001', 'Trailer', true), v('clip0000001', 'Clip', true)] } });
  assert.deepEqual((await call({ op: 'about', id: 'movie:8358' })).body, { text: 'A man and a volleyball.', trailer: 'official001', genres: ['Horror'] });
  assert.match(urls[0][0], /\/movie\/8358\?.*append_to_response=videos/);
  reply({ overview: '', videos: { results: [] } }); assert.deepEqual((await call({ op: 'about', id: 'tv:1' })).body, { text: '', trailer: null, genres: [] });
  assert.equal((await call({ op: 'about', id: 'person:1' })).body, null);
});

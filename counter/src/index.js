/* Visitor counter for kenansakarcan.org.
   POST /hit   - called by the site the first time a browser visits (it remembers in localStorage);
                 a salted daily hash also stops repeat counts within a day.
   GET  /stats - all-time totals: visitors, countries, and cities/states with at least MIN visitors.
   Privacy: no cookies, no IP stored. A visitor is recognized within one day by a salted hash of
   IP + browser, and those hashes are deleted the next day. Location is Cloudflare's city-level guess. */
const ORIGINS = ['https://kenansakarcan.org', 'https://www.kenansakarcan.org'];
const MIN = 1;   /* a city or state is listed once this many people have visited from it */
const BOTS = /bot|crawl|spider|slurp|preview|fetch|headless|lighthouse|monitor|curl|wget|python|httpclient/i;

function cors(req) {
  const o = req.headers.get('Origin');
  return {
    'Access-Control-Allow-Origin': ORIGINS.includes(o) ? o : ORIGINS[0],
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Vary': 'Origin'
  };
}
async function sha(s) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(b)].slice(0, 16).map(x => x.toString(16).padStart(2, '0')).join('');
}

async function hit(req, env) {
  const ua = req.headers.get('User-Agent') || '';
  if (!ORIGINS.includes(req.headers.get('Origin')) || !ua || BOTS.test(ua)) return;
  const cf = req.cf || {};
  if (!cf.country || cf.country === 'T1') return;   /* unknown or Tor */
  const day = new Date().toISOString().slice(0, 10);
  const ip = req.headers.get('CF-Connecting-IP') || '';
  const h = await sha(env.SALT + '|' + day + '|' + ip + '|' + ua);
  const r = await env.DB.prepare('INSERT OR IGNORE INTO seen (day, h) VALUES (?, ?)').bind(day, h).run();
  if (!r.meta.changes) return;   /* already counted today */
  const lat = cf.latitude ? Math.round(+cf.latitude * 10) / 10 : null;
  const lon = cf.longitude ? Math.round(+cf.longitude * 10) / 10 : null;
  await env.DB.prepare(
    `INSERT INTO places (country, region, city, lat, lon, n) VALUES (?, ?, ?, ?, ?, 1)
     ON CONFLICT (country, region, city) DO UPDATE SET n = n + 1`
  ).bind(cf.country, cf.region || '', cf.city || '', lat, lon).run();
}

async function stats(env) {
  const [tot, cities, regions] = await env.DB.batch([
    env.DB.prepare('SELECT COALESCE(SUM(n), 0) AS visitors, COUNT(DISTINCT country) AS countries FROM places'),
    env.DB.prepare(`SELECT city, region, country, lat, lon, n FROM places
                    WHERE city != '' AND lat IS NOT NULL AND n >= ? ORDER BY n DESC LIMIT 300`).bind(MIN),
    env.DB.prepare(`SELECT country, region, SUM(n) AS n FROM places WHERE region != ''
                    GROUP BY country, region HAVING SUM(n) >= ? ORDER BY n DESC LIMIT 200`).bind(MIN)
  ]);
  return {
    visitors: tot.results[0].visitors, countries: tot.results[0].countries,
    cities: cities.results, regions: regions.results, min: MIN, updated: new Date().toISOString()
  };
}

export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    const h = cors(req);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: h });
    if (url.pathname === '/hit' && req.method === 'POST') {
      ctx.waitUntil(hit(req, env).catch(() => {}));
      return new Response(null, { status: 204, headers: h });
    }
    if (url.pathname === '/stats' && req.method === 'GET') {
      const cache = caches.default, key = new Request(url.origin + '/stats?v=2');
      let res = await cache.match(key);
      if (!res) {
        res = Response.json(await stats(env), { headers: { 'Cache-Control': 'public, max-age=60' } });
        ctx.waitUntil(cache.put(key, res.clone()));
      }
      res = new Response(res.body, res);
      for (const k in h) res.headers.set(k, h[k]);
      return res;
    }
    return new Response('Not found', { status: 404, headers: h });
  },
  async scheduled(event, env) {
    const today = new Date().toISOString().slice(0, 10);
    await env.DB.prepare('DELETE FROM seen WHERE day < ?').bind(today).run();
  }
};

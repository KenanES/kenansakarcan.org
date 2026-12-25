/* Visitor counter for kenansakarcan.org.
   POST /hit   - called by the site the first time a browser visits (it remembers in localStorage);
                 a salted daily hash also stops repeat counts within a day, and each
                 network can add only a few visitors a day.
   POST /here  - sent about once a minute while a page is open, for the "here now" number.
   GET  /stats - all-time totals: visitors, countries, and cities/states with at least MIN visitors.
   Privacy: no cookies, no IP stored. A visitor is recognized within one day by a salted hash of
   IP + browser, and those hashes (and one of the network, for the limit) are deleted the next day. Location is Cloudflare's city-level guess. */
const ORIGINS = ['https://kenansakarcan.org', 'https://www.kenansakarcan.org'];
const MIN = 1;   /* a city or state is listed once this many people have visited from it */
const PER_NETWORK = 6;   /* at most this many new visitors a day from one address, so the count can't be pumped up */
const HERE = 150;   /* seconds since the last /here for a visitor to count as here now */
const BOTS = /bot|crawl|spider|slurp|preview|fetch|headless|lighthouse|monitor|curl|wget|python|httpclient/i;

function cors(req) {
  const o = req.headers.get('Origin');
  return {
    'Access-Control-Allow-Origin': ORIGINS.includes(o) ? o : ORIGINS[0],
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Vary': 'Origin',
    'X-Content-Type-Options': 'nosniff'
  };
}
async function sha(s) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(b)].slice(0, 16).map(x => x.toString(16).padStart(2, '0')).join('');
}

/* An IPv6 household controls a whole /64, so only the first four groups identify it */
function network(ip) {
  if (!ip.includes(':')) return ip;
  const [a, b] = ip.split('::'), head = a ? a.split(':') : [], tail = b ? b.split(':') : [];
  const full = b === undefined ? head : [...head, ...Array(Math.max(0, 8 - head.length - tail.length)).fill('0'), ...tail];
  return full.slice(0, 4).map(g => g.replace(/^0+(?=.)/, '')).join(':');
}

async function hit(req, env) {
  const ua = req.headers.get('User-Agent') || '';
  if (!ORIGINS.includes(req.headers.get('Origin')) || !ua || BOTS.test(ua)) return;
  const cf = req.cf || {};
  if (!cf.country || cf.country === 'T1') return;   /* unknown or Tor */
  const day = new Date().toISOString().slice(0, 10);
  const ip = req.headers.get('CF-Connecting-IP') || '';
  if (!ip || !env.SALT) return;
  const net = await sha(env.SALT + '|' + day + '|' + network(ip));
  const h = net + '-' + await sha(env.SALT + '|' + day + '|' + ip + '|' + ua);
  /* One statement, so parallel requests can't slip past the daily limit for a network */
  const r = await env.DB.prepare(
    `INSERT OR IGNORE INTO seen (day, h)
     SELECT ?1, ?2 WHERE (SELECT COUNT(*) FROM seen WHERE day = ?1 AND h >= ?3 || '-' AND h < ?3 || '.') < ?4`
  ).bind(day, h, net, PER_NETWORK).run();
  if (!r.meta.changes) return;   /* already counted today, or over the limit */
  const lat = cf.latitude ? Math.round(+cf.latitude * 10) / 10 : null;
  const lon = cf.longitude ? Math.round(+cf.longitude * 10) / 10 : null;
  await env.DB.prepare(
    `INSERT INTO places (country, region, city, lat, lon, n) VALUES (?, ?, ?, ?, ?, 1)
     ON CONFLICT (country, region, city) DO UPDATE SET n = n + 1`
  ).bind(cf.country, cf.region || '', cf.city || '', lat, lon).run();
}

/* Same scrambled daily code as hit(); rows are removed a few minutes after the page closes */
async function here(req, env) {
  const ua = req.headers.get('User-Agent') || '', ip = req.headers.get('CF-Connecting-IP') || '';
  if (!ORIGINS.includes(req.headers.get('Origin')) || !ua || BOTS.test(ua) || !ip || !env.SALT) return;
  const now = Math.floor(Date.now() / 1000), day = new Date().toISOString().slice(0, 10);
  const net = await sha(env.SALT + '|' + day + '|' + network(ip));
  const h = net + '-' + await sha(env.SALT + '|' + day + '|' + ip + '|' + ua);
  await env.DB.prepare(
    `INSERT INTO live (h, t) SELECT ?1, ?2
     WHERE (SELECT COUNT(*) FROM live WHERE h >= ?3 || '-' AND h < ?3 || '.' AND h != ?1) < ?4
     ON CONFLICT (h) DO UPDATE SET t = ?2`
  ).bind(h, now, net, PER_NETWORK).run();
}

async function stats(env) {
  const cut = Math.floor(Date.now() / 1000) - HERE;
  const [tot, cities, regions, nations, , live] = await env.DB.batch([
    env.DB.prepare('SELECT COALESCE(SUM(n), 0) AS visitors, COUNT(DISTINCT country) AS countries FROM places'),
    env.DB.prepare(`SELECT city, region, country, lat, lon, n FROM places
                    WHERE city != '' AND lat IS NOT NULL AND n >= ? ORDER BY n DESC LIMIT 300`).bind(MIN),
    env.DB.prepare(`SELECT country, region, SUM(n) AS n FROM places WHERE region != ''
                    GROUP BY country, region HAVING SUM(n) >= ? ORDER BY n DESC LIMIT 200`).bind(MIN),
    env.DB.prepare('SELECT country, SUM(n) AS n FROM places GROUP BY country ORDER BY n DESC'),
    env.DB.prepare('DELETE FROM live WHERE t < ?').bind(cut),
    env.DB.prepare('SELECT COUNT(*) AS n FROM live')
  ]);
  return {
    visitors: tot.results[0].visitors, countries: tot.results[0].countries,
    here: live.results[0].n, nations: nations.results,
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
    if (url.pathname === '/here' && req.method === 'POST') {
      ctx.waitUntil(here(req, env).catch(() => {}));
      return new Response(null, { status: 204, headers: h });
    }
    if (url.pathname === '/stats' && req.method === 'GET') {
      const cache = caches.default, key = new Request(url.origin + '/stats?v=3');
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

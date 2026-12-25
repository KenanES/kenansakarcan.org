/* Visitor map: every country with a visitor is filled in, deeper for more visitors.
   Shapes are ready-made SVG paths in world.json (made by build/make-map.mjs). */
(function () {
  var API = 'https://kenansakarcan-visits.kenan-sakarcan.workers.dev/stats';
  var NS = 'http://www.w3.org/2000/svg';
  var fmt = new Intl.NumberFormat('en-US');
  var names = (function () { try { return new Intl.DisplayNames(['en'], { type: 'region' }); } catch (e) { return null; } })();
  function country(c) { try { return (names && names.of(c)) || c; } catch (e) { return c; } }
  function count(n, one, many) { return fmt.format(n) + ' ' + (n === 1 ? one : many); }
  var mapEl = document.getElementById('map'), total = document.getElementById('total');

  function el(tag, attrs, parent) {
    var e = document.createElementNS(NS, tag);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }

  function draw(world, s) {
    var by = {}, max = 1;
    s.nations.forEach(function (r) { by[r.country] = r.n; max = Math.max(max, r.n); });
    var svg = el('svg', { viewBox: '0 0 ' + world.w + ' ' + world.h, role: 'img', 'aria-label': 'World map of visitors by country' });
    var tip = document.createElement('div'); tip.className = 'tip'; tip.hidden = true;
    /* A log scale, so one busy country doesn't wash out the rest */
    function tint(n) { return Math.round(max === 1 ? 100 : 32 + 68 * Math.log(n) / Math.log(max)) + '%'; }
    function mark(node, code) {
      node.setAttribute('class', node.getAttribute('class') + ' has');
      node.style.setProperty('--t', tint(by[code]));
      hover(node, country(code) + ' · ' + count(by[code], 'visitor', 'visitors'), tip);
    }
    el('path', { d: world.o, class: 'land' }, svg);
    var small = [];
    Object.keys(world.c).forEach(function (code) {
      var c = world.c[code];
      if (c.d) { var p = el('path', { d: c.d, class: 'land' }, svg); if (by[code]) mark(p, code); }
      if (c.x !== undefined && by[code]) small.push(code);
    });
    /* Places too small to see as a shape, such as Singapore, get a dot */
    small.forEach(function (code) { mark(el('circle', { cx: world.c[code].x, cy: world.c[code].y, r: 4, class: 'land' }, svg), code); });
    mapEl.replaceChildren(svg, tip);
  }

  function hover(node, text, tip) {
    function show() {
      var b = mapEl.getBoundingClientRect(), r = node.getBoundingClientRect();
      tip.textContent = text; tip.hidden = false;
      var half = tip.offsetWidth / 2, x = r.left + r.width / 2 - b.left;
      tip.style.left = Math.min(Math.max(x, half), b.width - half) + 'px';
      tip.style.top = Math.max(r.top + Math.min(r.height / 2, 60) - b.top, 34) + 'px';
    }
    node.addEventListener('pointerenter', show);
    node.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') tip.hidden = true; });
  }

  function table(id, rows, label) {
    var t = document.createElement('table'); t.className = 'tbl';
    rows.slice().sort(function (a, b) { return b.n - a.n; }).slice(0, 10).forEach(function (r) {
      var tr = t.insertRow(), a = tr.insertCell(), b = tr.insertCell(), l = label(r);
      a.textContent = l[0];
      if (l[1]) { var s = document.createElement('span'); s.className = 'sub'; s.textContent = ', ' + l[1]; a.appendChild(s); }
      b.className = 'n'; b.textContent = fmt.format(r.n);
    });
    document.getElementById(id).replaceChildren(t);
  }

  var shapes = fetch('world.json').then(function (r) { return r.json(); });
  fetch(API, { cache: 'no-cache' }).then(function (r) { return r.json(); }).then(function (s) {
    /* You are here, so never fewer than one */
    total.textContent = [count(s.visitors, 'visitor', 'visitors'), count(s.countries, 'country', 'countries'),
      fmt.format(Math.max(1, s.here || 0)) + ' here now'].join(' · ');
    table('cities', s.cities, function (c) { var p = c.country === 'US' ? c.region : country(c.country); return [c.city, p === c.city ? '' : p]; });
    table('regions', s.regions, function (r) { return [r.region, r.country === 'US' ? '' : country(r.country)]; });
    document.getElementById('lists').hidden = false;
    return shapes.then(function (w) { draw(w, s); });
  }).catch(function () { total.textContent = 'Visitor data could not load.'; });
})();

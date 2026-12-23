/* Visitor map and lists. */
(function () {
  var API = 'https://kenansakarcan-visits.kenan-sakarcan.workers.dev/stats';
  var GEO = {
    us: 'vendor/states-albers-10m.json',
    world: 'vendor/countries-110m.json'
  };
  var W = 975, H = 610, NS = 'http://www.w3.org/2000/svg';
  var fmt = new Intl.NumberFormat('en-US');
  var regionName = (function () { try { return new Intl.DisplayNames(['en'], { type: 'region' }); } catch (e) { return null; } })();
  function country(c) { return (regionName && regionName.of(c)) || c; }
  var stats = null, cache = {}, view = 'world';
  var mapEl = document.getElementById('map');

  function el(tag, attrs, parent) {
    var e = document.createElementNS(NS, tag);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function msg(text) { mapEl.innerHTML = '<div class="msg"></div>'; mapEl.firstChild.textContent = text; }
  function geo(v) {
    if (!cache[v]) cache[v] = fetch(GEO[v]).then(function (r) { return r.json(); });
    return cache[v];
  }

  function draw() {
    if (!stats) return;
    var v = view;
    geo(v).then(function (topo) {
      if (v !== view) return;
      mapEl.innerHTML = '';
      var svg = el('svg', { viewBox: '0 0 ' + W + ' ' + H, role: 'img', 'aria-label': v === 'us' ? 'Map of US visitors' : 'World map of visitors' }, mapEl);
      var tip = document.createElement('div'); tip.className = 'tip'; tip.hidden = true; mapEl.appendChild(tip);
      var proj, path;
      if (v === 'us') {
        proj = d3.geoAlbersUsa().scale(1300).translate([487.5, 305]);
        path = d3.geoPath();   /* this file is already projected */
        var seen = {};
        stats.regions.forEach(function (r) { if (r.country === 'US') seen[r.region] = r.n; });
        var max = Math.max.apply(null, [1].concat(Object.values(seen)));
        topojson.feature(topo, topo.objects.states).features.forEach(function (f) {
          var n = seen[f.properties.name];
          var p = el('path', { d: path(f), class: 'state' + (n ? ' has' : '') }, svg);
          if (n) { p.style.fillOpacity = (0.12 + 0.38 * Math.sqrt(n / max)).toFixed(2); hover(p, f.properties.name, n, tip); }
        });
        el('path', { d: path(topojson.mesh(topo, topo.objects.states, function (a, b) { return a !== b; })), class: 'borders' }, svg);
      } else {
        proj = d3.geoNaturalEarth1().fitExtent([[8, 8], [W - 8, H - 8]], { type: 'Sphere' });
        path = d3.geoPath(proj);
        el('path', { d: path(topojson.feature(topo, topo.objects.land)), class: 'land' }, svg);
        el('path', { d: path(topojson.mesh(topo, topo.objects.countries, function (a, b) { return a !== b; })), class: 'borders' }, svg);
      }
      var cities = stats.cities.filter(function (c) { return v === 'world' || c.country === 'US'; });
      var cmax = Math.max.apply(null, [1].concat(cities.map(function (c) { return c.n; })));
      cities.slice().sort(function (a, b) { return b.n - a.n; }).forEach(function (c) {
        var xy = proj([c.lon, c.lat]);
        if (!xy) return;
        var d = el('circle', { cx: xy[0].toFixed(1), cy: xy[1].toFixed(1), r: (3 + 11 * Math.sqrt(c.n / cmax)).toFixed(1), class: 'dot' }, svg);
        hover(d, c.city + ', ' + (c.country === 'US' ? c.region : country(c.country)), c.n, tip);
      });
      if (!cities.length) {
        var m = document.createElement('div'); m.className = 'msg'; m.style.pointerEvents = 'none';
        m.textContent = 'No visitors here yet.';
        mapEl.appendChild(m);
      }
    }).catch(function () { msg('The map could not load.'); });
  }

  function hover(node, label, n, tip) {
    node.addEventListener('mouseenter', function () {
      var b = mapEl.getBoundingClientRect(), r = node.getBoundingClientRect();
      tip.textContent = label + ' · ' + fmt.format(n) + (n === 1 ? ' visitor' : ' visitors');
      tip.style.left = (r.left + r.width / 2 - b.left) + 'px';
      tip.style.top = (r.top - b.top) + 'px';
      tip.hidden = false;
    });
    node.addEventListener('mouseleave', function () { tip.hidden = true; });
  }

  function table(id, rows, label) {
    var box = document.getElementById(id);
    if (!rows.length) { box.innerHTML = '<p class="empty"></p>'; box.firstChild.textContent = 'None yet.'; return; }
    var t = document.createElement('table'); t.className = 'tbl';
    rows.slice().sort(function (a, b) { return b.n - a.n; }).slice(0, 15).forEach(function (r) {
      var tr = t.insertRow(), a = tr.insertCell(), b = tr.insertCell();
      var l = label(r);
      a.textContent = l[0];
      if (l[1]) { var s = document.createElement('span'); s.className = 'sub'; s.textContent = ', ' + l[1]; a.appendChild(s); }
      b.className = 'n'; b.textContent = fmt.format(r.n);
    });
    box.appendChild(t);
  }

  Array.prototype.forEach.call(document.querySelectorAll('.tabs button'), function (b) {
    b.addEventListener('click', function () {
      view = b.getAttribute('data-view');
      document.querySelectorAll('.tabs button').forEach(function (x) { x.setAttribute('aria-selected', String(x === b)); });
      draw();
    });
  });

  fetch(API, { cache: 'no-cache' }).then(function (r) { return r.json(); }).then(function (s) {
    stats = s;
    document.getElementById('total').textContent = fmt.format(s.visitors) + (s.visitors === 1 ? ' all-time visitor' : ' all-time visitors') +
      ' from ' + fmt.format(s.countries) + (s.countries === 1 ? ' country' : ' countries');
    table('cities', s.cities, function (c) { return [c.city, c.country === 'US' ? c.region : country(c.country)]; });
    table('regions', s.regions, function (r) { return [r.region, r.country === 'US' ? '' : country(r.country)]; });
    draw();
  }).catch(function () { msg('Visitor data could not load.'); document.getElementById('total').textContent = 'Visitors'; });
})();

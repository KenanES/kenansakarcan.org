/* Visitor counting for kenansakarcan.org (no cookies; see counter/src/index.js).
   Every page sends one ping. On the homepage it also fills in "X visitors from Y countries". */
(function () {
  var API = 'https://kenansakarcan-visits.kenan-sakarcan.workers.dev';
  var live = /(^|\.)kenansakarcan\.org$/.test(location.hostname);
  if (live && window.fetch) {
    try { fetch(API + '/hit', { method: 'POST', keepalive: true }).catch(function () {}); } catch (e) {}
  }
  function fill() {
    var el = document.getElementById('visits');
    if (!el || !window.fetch) return;
    fetch(API + '/stats').then(function (r) { return r.json(); }).then(function (s) {
      if (!s.visitors) return;
      var n = new Intl.NumberFormat('en-US');
      el.textContent = n.format(s.visitors) + (s.visitors === 1 ? ' visitor' : ' visitors') + ' from ' +
        n.format(s.countries) + (s.countries === 1 ? ' country' : ' countries');
      el.hidden = false;
    }).catch(function () {});
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fill); else fill();
})();

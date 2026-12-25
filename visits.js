/* Visitor counting for kenansakarcan.org (no cookies; see counter/src/index.js).
   Each browser is counted once, ever: after its first ping it remembers in localStorage.
   On the homepage it also fills in "X all-time visitors from Y countries". */
(function () {
  var API = 'https://kenansakarcan-visits.kenan-sakarcan.workers.dev';
  var live = /(^|\.)kenansakarcan\.org$/.test(location.hostname);
  var KEY = 'visit-counted';
  function counted() { try { return !!localStorage.getItem(KEY); } catch (e) { return false; } }
  if (live && window.fetch && !counted()) {
    try {
      fetch(API + '/hit', { method: 'POST', keepalive: true }).then(function (r) {
        if (r.ok) { try { localStorage.setItem(KEY, new Date().toISOString().slice(0, 10)); } catch (e) {} }
      }).catch(function () {});
    } catch (e) {}
  }
  /* "Here now" on /visitors/: a small signal about once a minute while the page is on screen */
  function here() {
    if (document.visibilityState === 'visible') fetch(API + '/here', { method: 'POST', keepalive: true }).catch(function () {});
  }
  if (live && window.fetch) {
    here();
    setInterval(here, 60000);
    document.addEventListener('visibilitychange', here);
  }
  function fill() {
    var el = document.getElementById('visits');
    if (!el || !window.fetch) return;
    fetch(API + '/stats', { cache: 'no-cache' }).then(function (r) { return r.json(); }).then(function (s) {
      if (!s.visitors) return;
      var n = new Intl.NumberFormat('en-US');
      el.textContent = n.format(s.visitors) + (s.visitors === 1 ? ' all-time visitor' : ' all-time visitors') + ' from ' +
        n.format(s.countries) + (s.countries === 1 ? ' country' : ' countries');
      el.hidden = false;
    }).catch(function () {});
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fill); else fill();
})();

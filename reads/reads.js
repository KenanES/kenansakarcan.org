/* Type filters for the shelf. */
(function () {
  var chips = [].slice.call(document.querySelectorAll('.chip'));
  var vols = [].slice.call(document.querySelectorAll('.vol'));
  var names = chips.map(function (c) { return c.getAttribute('data-filter'); });
  function apply(kind) {
    if (names.indexOf(kind) < 0) kind = 'all';
    chips.forEach(function (c) { c.setAttribute('aria-pressed', String(c.getAttribute('data-filter') === kind)); });
    vols.forEach(function (v) { v.hidden = kind !== 'all' && v.getAttribute('data-kind') !== kind; });
  }
  chips.forEach(function (c) {
    c.addEventListener('click', function () {
      var kind = c.getAttribute('data-filter');
      apply(kind);
      try { history.replaceState(null, '', kind === 'all' ? location.pathname : '#' + kind); } catch (e) {}
    });
  });
  window.addEventListener('hashchange', function () { apply(location.hash.slice(1)); });
  apply(location.hash.slice(1));
})();

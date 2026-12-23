/* Category filters and the List / Gallery switch. */
(function () {
  var chips = Array.prototype.slice.call(document.querySelectorAll('.chip'));
  var cards = Array.prototype.slice.call(document.querySelectorAll('.item'));
  var names = chips.map(function (c) { return c.getAttribute('data-filter'); });
  function apply(cat) {
    if (names.indexOf(cat) < 0) cat = 'all';
    chips.forEach(function (c) { c.setAttribute('aria-pressed', String(c.getAttribute('data-filter') === cat)); });
    cards.forEach(function (card) { card.hidden = cat !== 'all' && card.getAttribute('data-cat') !== cat; });
  }
  chips.forEach(function (c) {
    c.addEventListener('click', function () {
      var cat = c.getAttribute('data-filter');
      apply(cat);
      try { history.replaceState(null, '', cat === 'all' ? location.pathname : '#' + cat); } catch (e) {}
    });
  });
  window.addEventListener('hashchange', function () { apply(location.hash.slice(1)); });
  apply(location.hash.slice(1));

  /* List or gallery view; the choice is remembered on this device */
  var page = document.querySelector('main.page');
  var views = Array.prototype.slice.call(document.querySelectorAll('.view-toggle button'));
  function setView(v) {
    if (v !== 'gallery') v = 'list';
    page.classList.toggle('gallery', v === 'gallery');
    views.forEach(function (b) { b.setAttribute('aria-pressed', String(b.getAttribute('data-view') === v)); });
    try { localStorage.setItem('favorites-view', v); } catch (e) {}
  }
  views.forEach(function (b) { b.addEventListener('click', function () { setView(b.getAttribute('data-view')); }); });
  var saved = null;
  try { saved = localStorage.getItem('favorites-view'); } catch (e) {}
  setView(saved || 'gallery');   /* gallery is the default view */
})();

/* Homepage: Seattle clock, photo carousel, paper airplane. */
  (function () {
    var t = document.getElementById('clock-time'), z = document.getElementById('clock-tz');
    var hh = document.getElementById('hand-h'), mm = document.getElementById('hand-m'), ss = document.getElementById('hand-s');
    var fmt = new Intl.DateTimeFormat('en-US', { timeZone: 'America/Los_Angeles', hour: 'numeric', minute: '2-digit', second: '2-digit', hourCycle: 'h12', timeZoneName: 'short' });
    function tick() {
      var parts = fmt.formatToParts(new Date());
      var get = function (k) { var p = parts.find(function (x) { return x.type === k; }); return p ? p.value : ''; };
      var h = (+get('hour')) % 12, m = +get('minute'), sec = +get('second');
      t.textContent = get('hour') + ':' + get('minute') + ' ' + get('dayPeriod');
      z.textContent = get('timeZoneName') || 'PST';
      if (hh) {
        hh.setAttribute('transform', 'rotate(' + (h * 30 + m * 0.5) + ' 12 12)');
        mm.setAttribute('transform', 'rotate(' + (m * 6 + sec * 0.1) + ' 12 12)');
        ss.setAttribute('transform', 'rotate(' + (sec * 6) + ' 12 12)');
      }
    }
    tick();
    setInterval(tick, 1000);
  })();

  (function () {
    var track = document.getElementById('carousel');
    var prev = document.getElementById('carousel-prev');
    var next = document.getElementById('carousel-next');
    function target(dir) {
      var slides = Array.prototype.slice.call(track.children);
      var x = track.scrollLeft;
      var max = track.scrollWidth - track.clientWidth;
      /* Past either end, wrap around to the other end */
      if (dir > 0 && x >= max - 1) return 0;
      if (dir < 0 && x <= 1) return max;
      var hit = dir > 0
        ? slides.filter(function (s) { return s.offsetLeft > x + 1; })[0]
        : slides.filter(function (s) { return s.offsetLeft < x - 1; }).pop();
      return hit ? hit.offsetLeft : x;
    }
    function move(dir) {
      track.scrollTo({ left: target(dir), behavior: 'auto' });
    }
    /* The barn video loops while it is on screen and pauses once scrolled away */
    var vid = document.getElementById('barn-video');
  if (vid) {
    var still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var play = function () {
      if (!vid.getAttribute('src')) vid.src = vid.getAttribute('data-src');   /* downloaded only when needed */
      var p = vid.play(); if (p && p.catch) p.catch(function () {});
    };
    var watch = function () {
      new IntersectionObserver(function (entries) {
        entries.forEach(function (e) {
          if (e.isIntersecting && e.intersectionRatio >= 0.15) { if (!still) play(); }
          else if (!e.isIntersecting) vid.pause();
        });
      }, { threshold: [0, 0.15] }).observe(vid);
    };
    /* The poster shows first; the video waits until the rest of the page has loaded */
    if ('IntersectionObserver' in window) {
      if (document.readyState === 'complete') watch(); else window.addEventListener('load', watch);
    }
    vid.addEventListener('click', function () { if (vid.paused) play(); else vid.pause(); });
  }
  /* Fetch the next couple of photos ahead of time so the arrows never land on a blank frame */
  function warm() {
    var edge = track.scrollLeft + track.clientWidth * 2;
    Array.prototype.forEach.call(track.children, function (s) {
      var i = s.querySelector('img[loading="lazy"]');
      if (i && s.offsetLeft < edge && s.offsetLeft + s.offsetWidth > track.scrollLeft - track.clientWidth) i.loading = 'eager';
    });
  }
  var warmTimer = null;
  function startWarm() {
    if (!('IntersectionObserver' in window)) { warm(); return; }
    new IntersectionObserver(function (entries, o) {
      if (!entries[0].isIntersecting) return;
      o.disconnect(); warm();
      track.addEventListener('scroll', function () { clearTimeout(warmTimer); warmTimer = setTimeout(warm, 80); }, { passive: true });
    }, { rootMargin: '300px' }).observe(track);
  }
  if (document.readyState === 'complete') startWarm(); else window.addEventListener('load', startWarm);
  prev.addEventListener('click', function () { move(-1); });
    next.addEventListener('click', function () { move(1); });
    track.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowLeft') { e.preventDefault(); move(-1); }
      if (e.key === 'ArrowRight') { e.preventDefault(); move(1); }
    });
  })();

  (function () {
    var root = document.getElementById('throw');
    var fly = document.getElementById('plane-fly');
    var path = document.getElementById('throw-path');
    var trail = document.getElementById('throw-trail');
    var btn = document.getElementById('throw-btn');
    if (!root || !path.getPointAtLength) { if (btn) btn.hidden = true; return; }
    var busy = false;
    var PLANE_TILT = -17;   /* the drawn plane points 17 degrees up; rotate it level before steering */

    function throwPlane() {
      if (busy) return;
      busy = true;
      trail.setAttribute('d', '');
      trail.style.opacity = '';
      root.hidden = false;
      var w = window.innerWidth, h = window.innerHeight;
      /* Float only in the top band of the page: the top eighth, and never lower than just above the name */
      var name = document.querySelector('.name-line');
      var k = Math.min(60, Math.max(46, w * .042)) / 224;      /* plane drawn about 46-60px wide */
      var half = 108 * k / 2 * 1.15;                           /* half its height, allowing for tilt */
      var limit = Math.min(h / 8, name ? name.getBoundingClientRect().top - 8 : h / 8);
      var ceil = half + 4, floor = Math.max(ceil, limit - half);
      var mid = (ceil + floor) / 2, amp = (floor - ceil) / 2 / 1.35;
      var x0 = -110, x1 = w + 110;
      var dur = Math.min(11000, Math.max(6500, (x1 - x0) / 150 * 1000));   /* a slow drift, about 150px a second */
      var pts = [], start = performance.now();
      function at(u) {
        return { x: x0 + (x1 - x0) * u, y: mid + amp * Math.sin(u * Math.PI * 2 * 1.6 + .6) + amp * .35 * Math.sin(u * Math.PI * 2 * 4.3) };
      }
      fly.setAttribute('visibility', 'visible');
      function frame(now) {
        var t = Math.min(1, (now - start) / dur);
        var p = at(t), q = at(Math.min(1, t + .002));
        var ang = Math.atan2(q.y - p.y, q.x - p.x) * 180 / Math.PI * .8 - PLANE_TILT;
        fly.setAttribute('transform', 'translate(' + p.x.toFixed(1) + ' ' + p.y.toFixed(1) + ') rotate(' + ang.toFixed(2) + ') scale(' + k.toFixed(3) + ')');
        pts.push(p.x.toFixed(1) + ' ' + p.y.toFixed(1));
        if (pts.length > 140) pts.shift();                    /* a short trail that follows the plane */
        trail.setAttribute('d', 'M ' + pts.join(' L '));
        if (t < 1) requestAnimationFrame(frame);
        else {
          fly.setAttribute('visibility', 'hidden');
          trail.style.opacity = '0';
          setTimeout(function () { root.hidden = true; busy = false; }, 900);
        }
      }
      requestAnimationFrame(frame);
    }

    /* The paper plane button sends another one any time */
    if (btn) btn.addEventListener('click', throwPlane);

    /* Automatic flight: once per visit, skipped for reduced motion unless ?throw is in the address */
    var replay = /[?&]throw\b/.test(location.search);
    if (!replay && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    try {
      if (!replay && sessionStorage.getItem('plane-thrown')) return;
      sessionStorage.setItem('plane-thrown', '1');
    } catch (e) {}
    throwPlane();
  })();

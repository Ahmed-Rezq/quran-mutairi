(function () {
  'use strict';
  var SURAHS = window.SURAHS || [];
  var AR = '٠١٢٣٤٥٦٧٨٩';
  function ar(n) { return String(n).replace(/[0-9]/g, function (d) { return AR[+d]; }); }
  function fmtDur(s) {
    var h = Math.floor(s / 3600), m = Math.round((s % 3600) / 60);
    if (h > 0) return ar(h) + ' س ' + ar(m) + ' د';
    return ar(Math.max(m, 1)) + ' د';
  }
  function norm(s) {
    return String(s)
      .replace(/[\u064B-\u0652\u0670\u06D6-\u06ED\u0640]/g, '')
      .replace(/[\u0623\u0625\u0622\u0671]/g, '\u0627')
      .replace(/\u0649/g, '\u064A').replace(/\u0629/g, '\u0647')
      .replace(/\u0624/g, '\u0648').replace(/\u0626/g, '\u064A')
      .replace(/\s+/g, ' ').trim();
  }
  var byN = {};
  SURAHS.forEach(function (s) { byN[s.n] = s; });

  var THEME_KEY = 'quran:theme';
  function theme() {
    return document.documentElement.getAttribute('data-theme') === 'desert' ? 'desert' : 'dark';
  }
  function artSrc(n) {
    var set = (window.COVERS && (window.COVERS[theme()] || window.COVERS.dark)) || {};
    return set[n] || '';
  }
  function applyTheme(t, save) {
    document.documentElement.setAttribute('data-theme', t);
    Array.prototype.forEach.call(document.querySelectorAll('[data-theme-btn]'), function (b) {
      b.setAttribute('aria-pressed', String(b.getAttribute('data-theme-btn') === t));
    });
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', t === 'desert' ? '#f4e4c7' : '#070d10');
    cards.forEach(function (c) {
      var img = c.querySelector('img');
      if (img) img.src = artSrc(c.getAttribute('data-n'));
    });
    if (save) { try { localStorage.setItem(THEME_KEY, t); } catch (e) {} }
  }

  var grid = document.getElementById('grid');
  var emptyEl = document.getElementById('empty');
  var countEl = document.getElementById('count');
  var qEl = document.getElementById('q');
  var resumeBtn = document.getElementById('resume');
  var filter = 'all';

  var PLAY_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5 L19 12 L8 19 Z" fill="currentColor"/></svg>';

  function cardEl(s) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'card';
    b.setAttribute('data-n', s.n);
    b.setAttribute('aria-label', 'سورة ' + s.name + '، ' + (s.rev === 'm' ? 'مكية' : 'مدنية') + '، ' + ar(s.ayahs) + ' آية');
    b.innerHTML =
      '<img class="card__art" src="' + artSrc(s.n) + '" alt="" width="400" height="400" loading="lazy" decoding="async">' +
      '<span class="card__body">' +
        '<span class="card__num">' + ar(s.n) + '</span>' +
        '<span class="card__name">' + s.name + '</span>' +
        '<span class="card__meta">' + ar(s.ayahs) + ' آية · ' + (s.rev === 'm' ? 'مكية' : 'مدنية') + ' · ' + fmtDur(s.dur) + '</span>' +
      '</span>' +
      '<span class="card__play">' + PLAY_SVG + '</span>';
    b.addEventListener('click', function () { open(s.n, true); });
    return b;
  }

  var cards = [];
  function render() {
    var frag = document.createDocumentFragment();
    cards = SURAHS.map(function (s) {
      var c = cardEl(s);
      c.style.setProperty('--d', Math.min(s.n * 6, 260) + 'ms');
      frag.appendChild(c);
      return c;
    });
    grid.appendChild(frag);
    observe();
    apply();
  }

  var io = ('IntersectionObserver' in window) ? new IntersectionObserver(function (entries) {
    entries.forEach(function (e) {
      if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
    });
  }, { rootMargin: '120px' }) : null;
  function observe() {
    cards.forEach(function (c) {
      if (io) io.observe(c); else c.classList.add('in');
    });
  }

  function matches(s) {
    if (filter !== 'all' && s.rev !== filter) return false;
    var q = qEl.value.trim();
    if (!q) return true;
    var nq = norm(q);
    var numMatch = q.replace(/[٠-٩]/g, function (d) { return AR.indexOf(d); });
    if (/^\d{1,3}$/.test(numMatch) && +numMatch === s.n) return true;
    return norm(s.name).indexOf(nq) !== -1 || norm(s.en).toLowerCase().indexOf(nq.toLowerCase()) !== -1;
  }

  function apply() {
    var shown = 0;
    cards.forEach(function (c, i) {
      var s = SURAHS[i], ok = matches(s);
      c.hidden = !ok;
      if (ok) { shown++; c.classList.add('in'); }
    });
    emptyEl.hidden = shown !== 0;
    countEl.textContent = shown === SURAHS.length
      ? 'كل السور · ' + ar(SURAHS.length) + ' سورة'
      : ar(shown) + ' من ' + ar(SURAHS.length) + ' سورة';
  }

  qEl.addEventListener('input', apply);
  Array.prototype.forEach.call(document.querySelectorAll('.chip'), function (chip) {
    chip.addEventListener('click', function () {
      filter = chip.getAttribute('data-filter');
      Array.prototype.forEach.call(document.querySelectorAll('.chip'), function (c) {
        c.classList.toggle('is-active', c === chip);
      });
      apply();
    });
  });

  /* ---------- player ---------- */
  var modal = document.getElementById('modal');
  var frame = document.getElementById('frame');
  var mNum = document.getElementById('modal-num');
  var mTitle = document.getElementById('modal-title');
  var mMeta = document.getElementById('modal-meta');
  var yt = document.getElementById('yt');
  var prev = document.getElementById('prev');
  var next = document.getElementById('next');
  var closeBtn = document.getElementById('close');
  var current = null;
  var lastFocus = null;

  function store(n) { try { localStorage.setItem('quran:last', String(n)); } catch (e) {} }
  function stored() { try { var v = localStorage.getItem('quran:last'); return v ? +v : null; } catch (e) { return null; } }

  function open(n, focusFrame) {
    var s = byN[n]; if (!s) return;
    current = n;
    lastFocus = document.activeElement;
    mNum.textContent = ar(s.n);
    mTitle.textContent = 'سورة ' + s.name;
    mMeta.textContent = ar(s.ayahs) + ' آية · ' + (s.rev === 'm' ? 'مكية' : 'مدنية') + ' · ' + fmtDur(s.dur) + ' · ' + s.en;
    yt.href = 'https://youtu.be/' + s.vid;
    prev.disabled = n <= 1;
    next.disabled = n >= 114;
    frame.innerHTML = '<div class="loading">جارٍ تحميل التلاوة…</div>' +
      '<iframe src="https://www.youtube-nocookie.com/embed/' + s.vid + '?autoplay=1&rel=0&modestbranding=1&playsinline=1&hl=ar" ' +
      'title="سورة ' + s.name + ' بصوت سليمان المطيري" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowfullscreen></iframe>';
    modal.hidden = false;
    document.body.style.overflow = 'hidden';
    document.title = 'سورة ' + s.name + ' · القرآن الكريم';
    store(n);
    updateResume();
    if (focusFrame) closeBtn.focus();
    if (location.hash !== '#surah-' + n) history.pushState({ surah: n }, '', '#surah-' + n);
  }

  function close(fromPop) {
    if (modal.hidden) return;
    modal.hidden = true;
    frame.innerHTML = '';
    document.body.style.overflow = '';
    current = null;
    document.title = 'القرآن الكريم · بصوت القارئ سليمان المطيري';
    if (!fromPop && location.hash.indexOf('#surah-') === 0) history.pushState({}, '', location.pathname + location.search);
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  function step(d) {
    var n = (current || 1) + d;
    if (n >= 1 && n <= 114) open(n, false);
  }

  closeBtn.addEventListener('click', function () { close(false); });
  prev.addEventListener('click', function () { step(-1); });
  next.addEventListener('click', function () { step(1); });
  modal.addEventListener('click', function (e) { if (e.target === modal) close(false); });
  document.addEventListener('keydown', function (e) {
    if (modal.hidden) return;
    if (e.key === 'Escape') { e.preventDefault(); close(false); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); step(1); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); step(-1); }
  });

  function updateResume() {
    var n = stored();
    if (n && byN[n]) {
      resumeBtn.hidden = false;
      resumeBtn.textContent = 'تابع من سورة ' + byN[n].name;
      resumeBtn.onclick = function () { open(n, true); };
    } else {
      resumeBtn.hidden = true;
    }
  }

  function fromHash() {
    var m = /^#surah-(\d{1,3})$/.exec(location.hash);
    if (m && byN[+m[1]]) open(+m[1], true);
  }
  window.addEventListener('popstate', function () {
    if (location.hash.indexOf('#surah-') === 0) fromHash(); else close(true);
  });
  window.addEventListener('hashchange', function () {
    if (location.hash.indexOf('#surah-') === 0) fromHash(); else close(true);
  });

  Array.prototype.forEach.call(document.querySelectorAll('[data-theme-btn]'), function (b) {
    b.addEventListener('click', function () { applyTheme(b.getAttribute('data-theme-btn'), true); });
  });

  render();
  applyTheme(theme(), false);
  updateResume();
  fromHash();
})();

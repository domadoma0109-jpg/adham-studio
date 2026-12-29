/* Small, dependency-free behaviour for the studio site.
   1. instant search + format filter  2. tap-to-play video (nothing preloads)
   3. mobile menu  4. sticky header  5. download toast                    */
(function () {
  'use strict';

  var $  = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };

  /* Arabic-aware normaliser: diacritics, tatweel, alef/ya/ta-marbuta variants,
     so «إضاءة» matches «اضاءه» and «قهوه» matches «قهوة». */
  function norm(str) {
    return (str || '')
      .toLowerCase()
      .replace(/[\u064B-\u0652\u0670\u0640]/g, '')
      .replace(/[أإآٱ]/g, 'ا')
      .replace(/ى/g, 'ي')
      .replace(/ؤ/g, 'و')
      .replace(/ئ/g, 'ي')
      .replace(/ة/g, 'ه')
      .replace(/[^\w\u0600-\u06FF]+/g, ' ')
      .trim();
  }

  /* ---------- search + filter ---------- */
  var cards    = $$('.vcard');
  var sections = $$('.vsec');
  var input    = $('#q');
  var clearBtn = $('#q-clear');
  var countEl  = $('#count');
  var emptyEl  = $('#empty');
  var chips    = $$('.chip');
  var activeSec = 'all';

  var index = cards.map(function (card) {
    var t = $('.vtitle', card);
    var secEl = card.closest('.vsec');
    var secName = secEl ? $('.vsec-title', secEl).textContent : '';
    var hay = norm([t ? t.textContent : '', card.getAttribute('data-tags') || '', secName].join(' '));
    return { el: card, sec: card.getAttribute('data-sec'), hay: hay };
  });

  chips.forEach(function (chip) {
    var f = chip.getAttribute('data-filter');
    var n = f === 'all' ? index.length : index.filter(function (it) { return it.sec === f; }).length;
    var slot = $('.n', chip);
    if (slot) slot.textContent = n ? String(n) : '';
  });

  function arabicCount(n) {
    if (n === 0) return 'مفيش نتايج';
    if (n === 1) return 'فيديو واحد';
    if (n === 2) return 'فيديوين';
    if (n >= 3 && n <= 10) return n + ' فيديوهات';
    return n + ' فيديو';
  }

  function apply() {
    var words = norm(input.value).split(' ').filter(Boolean);
    var shown = 0;
    var queryCounts = { all: 0, ugc: 0, cin: 0 };

    index.forEach(function (it) {
      var okQ = words.every(function (w) { return it.hay.indexOf(w) !== -1; });
      if (okQ) {
        queryCounts.all++;
        if (queryCounts[it.sec] !== undefined) queryCounts[it.sec]++;
      }
      var okSec = activeSec === 'all' || it.sec === activeSec;
      var on = okSec && okQ;
      it.el.hidden = !on;
      if (on) shown++;
    });

    chips.forEach(function (chip) {
      var slot = $('.n', chip);
      if (slot) slot.textContent = String(queryCounts[chip.getAttribute('data-filter')] || 0);
    });

    // hide a whole section when the filter leaves it empty, and keep its
    // visible counter in sync with search/filter results
    sections.forEach(function (sec) {
      var visible = $$('.vcard', sec).filter(function (c) { return !c.hidden; }).length;
      sec.hidden = visible === 0;
      var badge = $('.vsec-count', sec);
      if (badge) badge.textContent = arabicCount(visible);
    });

    countEl.textContent = arabicCount(shown);
    emptyEl.classList.toggle('is-on', shown === 0);
    clearBtn.hidden = !input.value;
  }

  input.addEventListener('input', apply);
  input.addEventListener('search', apply);

  clearBtn.addEventListener('click', function () { input.value = ''; apply(); input.focus(); });

  $('#empty-reset').addEventListener('click', function () {
    input.value = '';
    activeSec = 'all';
    chips.forEach(function (c) { c.setAttribute('aria-pressed', String(c.getAttribute('data-filter') === 'all')); });
    apply();
  });

  chips.forEach(function (chip) {
    chip.addEventListener('click', function () {
      activeSec = chip.getAttribute('data-filter');
      chips.forEach(function (c) { c.setAttribute('aria-pressed', String(c === chip)); });
      apply();
    });
  });

  document.addEventListener('keydown', function (e) {
    if (e.key !== '/' || e.metaKey || e.ctrlKey) return;
    var t = e.target;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
    e.preventDefault();
    input.focus();
    input.select();
  });

  apply();

  /* ---------- tap to play: the video file is only fetched on tap ---------- */
  var playing = null;

  function stopPlaying() {
    if (!playing) return;
    playing.video.pause();
    playing.video.removeAttribute('src');
    playing.video.load();
    playing.video.hidden = true;
    playing.video.remove();
    playing.btn.hidden = false;
    playing.poster.hidden = false;
    if (playing.thumb) playing.thumb.classList.remove('is-playing');
    playing = null;
  }

  $$('.vplay').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var thumb = btn.closest('.vthumb');
      var poster = $('.vposter', thumb);
      if (playing && playing.video === $('.vplayer', thumb)) { stopPlaying(); return; }
      stopPlaying();

      var video = document.createElement('video');
      video.className = 'vplayer';
      video.setAttribute('controls', '');
      video.setAttribute('playsinline', '');
      video.setAttribute('preload', 'auto');
      video.src = btn.getAttribute('data-video');
      video.setAttribute('aria-label', btn.getAttribute('aria-label'));
      thumb.appendChild(video);
      thumb.classList.add('is-playing');
      video.addEventListener('ended', stopPlaying);
      poster.hidden = true;
      btn.hidden = true;
      video.play().catch(function () {});
      playing = { video: video, btn: btn, poster: poster, thumb: thumb };
    });
  });

  /* ---------- mobile menu ---------- */
  var menuBtn = $('#menu-btn');
  var menu = $('#mobile-menu');
  menuBtn.addEventListener('click', function () {
    var open = menu.classList.toggle('is-open');
    menuBtn.setAttribute('aria-expanded', String(open));
    menuBtn.setAttribute('aria-label', open ? 'اقفل القائمة' : 'افتح القائمة');
  });
  $$('a', menu).forEach(function (a) {
    a.addEventListener('click', function () {
      menu.classList.remove('is-open');
      menuBtn.setAttribute('aria-expanded', 'false');
    });
  });

  /* ---------- sticky header shadow ---------- */
  var header = $('#site-header');
  var onScroll = function () { header.classList.toggle('is-stuck', window.scrollY > 8); };
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });

  /* ---------- download toast ---------- */
  var toast = $('#toast');
  var toastText = $('#toast-text');
  var toastTimer;
  $$('a[download]').forEach(function (a) {
    a.addEventListener('click', function () {
      var name = (a.getAttribute('aria-label') || 'الملف').replace(/^نزّل (فيديو |ملف )?/, '');
      toastText.textContent = 'بدأ تحميل: ' + name;
      toast.classList.add('is-on');
      clearTimeout(toastTimer);
      toastTimer = setTimeout(function () { toast.classList.remove('is-on'); }, 2800);
    });
  });

  var year = $('#year');
  if (year) year.textContent = String(new Date().getFullYear());
})();

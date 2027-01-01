/* Adham Studio — public site behaviour.
   1. video cards are built from assets/data/videos.json (only visible ones)
   2. instant search + format filter, counters follow visibility
   3. tap-to-play video (nothing preloads)
   4. mobile menu, sticky header, download toast
   5. owner entry: tap the logo 5 times quickly (not shown to visitors) */
(function () {
  'use strict';

  var $  = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };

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

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  var PLAY_SVG = '<span class="ring"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.2v13.6c0 .5.5.8.9.6l10.4-6.8c.4-.2.4-.8 0-1L8.9 4.6c-.4-.2-.9.1-.9.6z"/></svg></span>';
  var DL_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v11"/><path d="m7 11 5 5 5-5"/><path d="M5 20h14"/></svg>';
  var WA_NUMBER = '201118249686';

  function cardHTML(v) {
    var waText = encodeURIComponent('السلام عليكم، عايز إعلان زي نموذج: ' + v.title);
    var badge = v.badge ? '<span class="vbadge">' + esc(v.badge) + '</span>' : '';
    var dur = v.duration ? '<span class="vdur">' + esc(v.duration) + '</span>' : '';
    var poster = v.poster
      ? '<img class="vposter" src="' + esc(v.poster) + '" alt="' + esc(v.alt || v.title) + '" width="480" height="854" loading="lazy" decoding="async">'
      : '<span class="vposter vposter--empty" aria-hidden="true"></span>';
    var dl = v.download !== null && v.video
      ? '<a class="vdl" href="' + esc(v.video) + '" download="' + esc(v.download || '') + '" aria-label="نزّل فيديو ' + esc(v.alt || v.title) + '">' + DL_SVG + '</a>'
      : '';
    return '<article class="vcard" data-sec="' + esc(v.section) + '" data-tags="' + esc(v.tags || '') + '">' +
      '<div class="vthumb">' + poster + badge +
        '<button class="vplay" type="button" data-video="' + esc(v.video) + '" aria-label="شغّل فيديو ' + esc(v.alt || v.title) + '">' + PLAY_SVG + '</button>' +
        dur +
      '</div>' +
      '<div class="vbody"><h3 class="vtitle">' + esc(v.title) + '</h3>' + dl + '</div>' +
      (v.desc ? '<p class="vdesc">' + esc(v.desc) + '</p>' : '') +
      '<a class="vcta" href="https://wa.me/' + WA_NUMBER + '?text=' + waText + '" target="_blank" rel="noopener">عايز زي ده</a>' +
    '</article>';
  }

  /* ---------- search + filter (bound after cards render) ---------- */
  var input    = $('#q');
  var clearBtn = $('#q-clear');
  var countEl  = $('#count');
  var emptyEl  = $('#empty');
  var chips    = $$('.chip');
  var sections = $$('.vsec');
  var activeSec = 'all';
  var index = [];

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

  function buildIndex() {
    index = $$('.vcard').map(function (card) {
      var t = $('.vtitle', card);
      var secEl = card.closest('.vsec');
      var secName = secEl ? $('.vsec-title', secEl).textContent : '';
      var hay = norm([t ? t.textContent : '', card.getAttribute('data-tags') || '', secName].join(' '));
      return { el: card, sec: card.getAttribute('data-sec'), hay: hay };
    });
  }

  /* ---------- tap to play ---------- */
  var playing = null;
  function stopPlaying() {
    if (!playing) return;
    playing.video.pause();
    playing.video.removeAttribute('src');
    playing.video.load();
    playing.video.hidden = true;
    playing.video.remove();
    playing.btn.hidden = false;
    if (playing.poster) playing.poster.hidden = false;
    if (playing.thumb) playing.thumb.classList.remove('is-playing');
    playing = null;
  }

  function bindPlay(scope) {
    $$('.vplay', scope).forEach(function (btn) {
      if (btn.dataset.bound) return;
      btn.dataset.bound = '1';
      btn.addEventListener('click', function () {
        var thumb = btn.closest('.vthumb');
        var poster = $('.vposter', thumb);
        if (playing && playing.video === $('.vplayer', thumb)) { stopPlaying(); return; }
        stopPlaying();
        var video = document.createElement('video');
        video.className = 'vplayer';
        video.setAttribute('controls', '');
        video.setAttribute('playsinline', '');
        video.setAttribute('preload', 'none');
        video.src = btn.getAttribute('data-video');
        video.setAttribute('aria-label', btn.getAttribute('aria-label'));
        thumb.appendChild(video);
        thumb.classList.add('is-playing');
        video.addEventListener('ended', stopPlaying);
        if (poster) poster.hidden = true;
        btn.hidden = true;
        video.play().catch(function () {});
        playing = { video: video, btn: btn, poster: poster, thumb: thumb };
      });
    });
  }

  /* ---------- download toast ---------- */
  var toast = $('#toast');
  var toastText = $('#toast-text');
  var toastTimer;
  function bindDownloads(scope) {
    $$('a[download]', scope).forEach(function (a) {
      if (a.dataset.bound) return;
      a.dataset.bound = '1';
      a.addEventListener('click', function () {
        var name = (a.getAttribute('aria-label') || 'الملف').replace(/^نزّل (فيديو |ملف )?/, '');
        toastText.textContent = 'بدأ تحميل: ' + name;
        toast.classList.add('is-on');
        clearTimeout(toastTimer);
        toastTimer = setTimeout(function () { toast.classList.remove('is-on'); }, 2800);
      });
    });
  }

  /* ---------- load catalogue: only visible videos reach visitors ---------- */
  function renderCatalogue(data) {
    var videos = (data && data.videos) || [];
    ['ugc', 'cin'].forEach(function (sec) {
      var grid = $('[data-grid="' + sec + '"]');
      if (!grid) return;
      grid.innerHTML = videos
        .filter(function (v) { return v.section === sec && v.visible !== false; })
        .map(cardHTML).join('');
    });
    var statEl = $('#stat-videos');
    if (statEl) statEl.textContent = String(videos.filter(function (v) {
      return (v.section === 'ugc' || v.section === 'cin') && v.visible !== false;
    }).length);
    var reel = videos.filter(function (v) { return v.section === 'reel'; })[0];
    var reelBlock = $('#showreel-block');
    if (reelBlock && reel && reel.visible === false) reelBlock.hidden = true;
    buildIndex();
    bindPlay(document);
    bindDownloads(document);
    apply();
  }

  fetch('assets/data/videos.json', { cache: 'no-cache' })
    .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(renderCatalogue)
    .catch(function () {
      buildIndex();
      bindPlay(document);
      bindDownloads(document);
      countEl.textContent = '';
      emptyEl.classList.add('is-on');
    });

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

  /* ---------- order form -> WhatsApp message (no backend) ---------- */
  var orderForm = $('#order-form');
  var ORDER_PRICES = {'إعلان UGC بشخص يقدّم المنتج|حتى 25 ثانية':[420,1],'إعلان UGC بشخص يقدّم المنتج|حتى 40 ثانية':[700,1],'إعلان سينمائي|حتى 25 ثانية':[280,1],'إعلان سينمائي|حتى 40 ثانية':[560,1],'إعلان سينمائي|حتى 60 ثانية':[980,1],'الباقة المزدوجة (UGC + سينمائي)':[595,2],'الباكدج الشهري':[2400,8]}; function orderPrice() { if (!orderForm) return null; var s = orderForm.elements.service.value; var d = orderForm.elements.duration.value; var q = orderForm.elements.quality ? orderForm.elements.quality.value : '720'; var p = ORDER_PRICES[s + '|' + d] || ORDER_PRICES[s]; if (!p) return null; if (q === '360') return p[0] / 2; if (q === '1080') return p[0] + 200 * p[1]; return p[0]; } function updateOrderPrice() { var el = document.querySelector('#order-price'); if (!el) return; var price = orderPrice(); el.textContent = price == null ? 'السعر: يتحدد على واتساب حسب الاختيار' : 'السعر: ' + price + ' جنيه'; } if (orderForm) { ['service','duration','quality'].forEach(function (n) { var fld = orderForm.elements[n]; if (fld) fld.addEventListener('change', updateOrderPrice); }); updateOrderPrice(); } if (orderForm) {
    orderForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var f = new FormData(orderForm);
      var lines = [
        'السلام عليكم، عايز أطلب فيديو إعلاني من Adham Studio',
        'الاسم: ' + (f.get('name') || ''),
        'نوع الخدمة: ' + (f.get('service') || ''),
        'المنتج/المحل: ' + (f.get('product') || ''),
        'مدة الفيديو: ' + (f.get('duration') || ''), 'جودة الفيديو: ' + (f.get('quality') || '720') + 'p', 'السعر: ' + (orderPrice() == null ? 'يتحدد على واتساب حسب الاختيار' : orderPrice() + ' جنيه')
      ];
      var details = (f.get('details') || '').toString().trim();
      if (details) lines.push('تفاصيل: ' + details);
      window.open('https://wa.me/' + WA_NUMBER + '?text=' + encodeURIComponent(lines.join('\n')), '_blank', 'noopener');
    });
  }

  /* ---------- owner entry: 5 quick taps on the logo ---------- */
  var brand = $('.brand');
  if (brand) {
    var taps = 0, tapTimer = null;
    brand.addEventListener('click', function (e) {
      taps++;
      clearTimeout(tapTimer);
      tapTimer = setTimeout(function () { taps = 0; }, 2500);
      if (taps >= 5) {
        e.preventDefault();
        taps = 0;
        window.location.href = 'admin.html';
      }
    });
  }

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

  var year = $('#year');
  if (year) year.textContent = String(new Date().getFullYear());
})();

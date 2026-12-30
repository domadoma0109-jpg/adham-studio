/* Adham Studio — service page: render visible videos of this section from videos.json */
(function () {
  'use strict';
  var WA_NUMBER = '201118249686';
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  var PLAY_SVG = '<span class="ring"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.2v13.6c0 .5.5.8.9.6l10.4-6.8c.4-.2.4-.8 0-1L8.9 4.6c-.4-.2-.9.1-.9.6z"/></svg></span>';
  function cardHTML(v) {
    var waText = encodeURIComponent('السلام عليكم، عايز إعلان زي نموذج: ' + v.title);
    var badge = v.badge ? '<span class="vbadge">' + esc(v.badge) + '</span>' : '';
    var dur = v.duration ? '<span class="vdur">' + esc(v.duration) + '</span>' : '';
    var poster = v.poster
      ? '<img class="vposter" src="' + esc(v.poster) + '" alt="' + esc(v.alt || v.title) + '" width="480" height="854" loading="lazy" decoding="async">'
      : '<span class="vposter vposter--empty" aria-hidden="true"></span>';
    return '<article class="vcard" data-sec="' + esc(v.section) + '">' +
      '<div class="vthumb">' + poster + badge +
        '<button class="vplay" type="button" data-video="' + esc(v.video) + '" aria-label="شغّل فيديو ' + esc(v.alt || v.title) + '">' + PLAY_SVG + '</button>' + dur +
      '</div><div class="vbody"><h3 class="vtitle">' + esc(v.title) + '</h3></div>' +
      (v.desc ? '<p class="vdesc">' + esc(v.desc) + '</p>' : '') +
      '<a class="vcta" href="https://wa.me/' + WA_NUMBER + '?text=' + waText + '" target="_blank" rel="noopener">عايز زي ده</a></article>';
  }
  var playing = null;
  function stopPlaying() {
    if (!playing) return;
    playing.video.pause(); playing.video.removeAttribute('src'); playing.video.load();
    playing.video.remove(); playing.btn.hidden = false;
    if (playing.poster) playing.poster.hidden = false;
    if (playing.thumb) playing.thumb.classList.remove('is-playing');
    playing = null;
  }
  function bindPlay() {
    Array.prototype.forEach.call(document.querySelectorAll('.vplay'), function (btn) {
      btn.addEventListener('click', function () {
        var thumb = btn.closest('.vthumb');
        var poster = thumb.querySelector('.vposter');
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
  var grid = document.querySelector('[data-grid]');
  if (grid) {
    var sec = grid.getAttribute('data-grid');
    fetch('assets/data/videos.json', { cache: 'no-cache' })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (data) {
        var list = ((data && data.videos) || []).filter(function (v) {
          return v.section === sec && v.visible !== false;
        });
        grid.innerHTML = list.map(cardHTML).join('');
        var badge = document.querySelector('.vsec-count');
        if (badge) badge.textContent = list.length + ' فيديو';
        bindPlay();
      })
      .catch(function () { grid.innerHTML = ''; });
  }
  var year = document.getElementById('year');
  if (year) year.textContent = String(new Date().getFullYear());
})();

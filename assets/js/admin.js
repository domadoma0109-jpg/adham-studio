/* Adham Studio — private video admin.
   Login = a fine-grained GitHub token (Contents read/write on this repo only).
   With "remember me on this device" the token is kept in localStorage in this
   browser only, so Adham enters directly next time from the same browser;
   without it, the token lives in sessionStorage for the current session only.
   Logout removes it from both stores. The token is sent only to
   api.github.com. Saving writes assets/data/videos.json through the GitHub
   Contents API, so visibility decisions go live on the published site.
   Preview mode (no token) can view/edit/export/import, but cannot publish. */
(function () {
  'use strict';

  var OWNER = 'domadoma0109-jpg';
  var REPO = 'adham-studio';
  var BRANCH = 'main';
  var DATA_PATH = 'assets/data/videos.json';
  var API = 'https://api.github.com/repos/' + OWNER + '/' + REPO + '/contents/' + DATA_PATH;

  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };

  var TOKEN_KEY = 'adm-token';

  function storedToken() {
    try { return localStorage.getItem(TOKEN_KEY) || sessionStorage.getItem(TOKEN_KEY) || ''; }
    catch (e) { return ''; }
  }
  function persistToken(token, remember) {
    try {
      if (remember) {
        localStorage.setItem(TOKEN_KEY, token);
        sessionStorage.removeItem(TOKEN_KEY);
      } else {
        sessionStorage.setItem(TOKEN_KEY, token);
        localStorage.removeItem(TOKEN_KEY);
      }
    } catch (e) { /* storage unavailable: token stays in memory for this page */ }
  }
  function forgetToken() {
    try { localStorage.removeItem(TOKEN_KEY); } catch (e) {}
    try { sessionStorage.removeItem(TOKEN_KEY); } catch (e) {}
  }

  var state = {
    token: storedToken(),
    mode: null,            // 'token' | 'preview'
    data: null,            // {version, videos:[...]}
    sha: null,             // blob sha of videos.json on GitHub
    dirty: false,
    filter: 'all',
    query: ''
  };

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function norm(str) {
    return (str || '').toLowerCase()
      .replace(/[\u064B-\u0652\u0670\u0640]/g, '')
      .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ؤ/g, 'و')
      .replace(/ئ/g, 'ي').replace(/ة/g, 'ه')
      .replace(/[^\w\u0600-\u06FF]+/g, ' ').trim();
  }
  function setStatus(el, msg, kind) {
    el.textContent = msg || '';
    el.className = 'status' + (kind ? ' ' + kind : '');
  }
  function b64encodeUtf8(str) {
    var bytes = new TextEncoder().encode(str);
    var bin = '';
    bytes.forEach(function (b) { bin += String.fromCharCode(b); });
    return btoa(bin);
  }
  function b64decodeUtf8(b64) {
    var bin = atob(b64.replace(/\n/g, ''));
    var bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  }

  function ghHeaders() {
    return {
      'Authorization': 'Bearer ' + state.token,
      'Accept': 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28'
    };
  }

  /* Load the catalogue: fresh from GitHub when we have a token (with sha for
     saving), otherwise the published file next to this page. */
  function loadCatalogue() {
    if (state.mode === 'token') {
      return fetch(API + '?ref=' + BRANCH, { headers: ghHeaders(), cache: 'no-store' })
        .then(function (r) {
          if (r.status === 401 || r.status === 403) throw new Error('التوكن مرفوض أو صلاحيته مش كفاية للريبو ده.');
          if (!r.ok) throw new Error('GitHub رد بـ ' + r.status);
          return r.json();
        })
        .then(function (j) {
          state.sha = j.sha;
          return JSON.parse(b64decodeUtf8(j.content));
        });
    }
    return fetch(DATA_PATH, { cache: 'no-cache' })
      .then(function (r) { if (!r.ok) throw new Error('مش قادر أقرأ ملف البيانات (' + r.status + ')'); return r.json(); });
  }

  function portfolio() {
    return state.data.videos.filter(function (v) { return v.section === 'ugc' || v.section === 'cin'; });
  }

  function renderStats() {
    var all = portfolio();
    var vis = all.filter(function (v) { return v.visible !== false; }).length;
    var ugc = all.filter(function (v) { return v.section === 'ugc'; }).length;
    var cin = all.filter(function (v) { return v.section === 'cin'; }).length;
    var reel = state.data.videos.filter(function (v) { return v.section === 'reel'; })[0];
    var items = [
      [all.length, 'فيديو في المعرض', ''],
      [vis, 'ظاهر للناس', 'is-visible-stat'],
      [all.length - vis, 'مخفي', 'is-hidden-stat'],
      [ugc, 'UGC', ''],
      [cin, 'سينمائي', '']
    ];
    $('#stats').innerHTML = items.map(function (it) {
      return '<div class="stat ' + it[2] + '"><b>' + it[0] + '</b><span>' + it[1] + '</span></div>';
    }).join('') + (reel
      ? '<div class="stat"><b>' + (reel.visible === false ? 'مخفي' : 'ظاهر') + '</b><span>الشوريل</span></div>'
      : '');
  }

  function secLabel(v) {
    return v.section === 'ugc' ? 'UGC' : v.section === 'cin' ? 'سينمائي' : 'شوريل';
  }

  function matches(v) {
    if (state.filter === 'ugc' && v.section !== 'ugc') return false;
    if (state.filter === 'cin' && v.section !== 'cin') return false;
    if (state.filter === 'visible' && v.visible === false) return false;
    if (state.filter === 'hidden' && v.visible !== false) return false;
    if (state.query) {
      var hay = norm([v.title, v.desc, v.tags, secLabel(v)].join(' '));
      var words = norm(state.query).split(' ').filter(Boolean);
      if (!words.every(function (w) { return hay.indexOf(w) !== -1; })) return false;
    }
    return true;
  }

  function renderGrid() {
    var grid = $('#adm-grid');
    var list = state.data.videos.filter(matches);
    $('#adm-empty').hidden = list.length !== 0;
    grid.innerHTML = list.map(function (v) {
      var on = v.visible !== false;
      var media = v.poster
        ? '<video controls preload="none" playsinline poster="' + esc(v.poster) + '" src="' + esc(v.video) + '"></video>'
        : '<video controls preload="none" playsinline src="' + esc(v.video) + '"></video>';
      return '<article class="adm-card' + (on ? '' : ' is-hidden') + '" data-id="' + esc(v.id) + '">' +
        '<div class="adm-thumb">' + media +
          '<span class="adm-state">' + (on ? 'ظاهر' : 'مخفي') + '</span>' +
          '<span class="adm-sec">' + secLabel(v) + (v.duration ? ' · ' + esc(v.duration) : '') + '</span>' +
        '</div>' +
        '<div class="adm-body">' +
          '<h3>' + esc(v.title) + '</h3>' +
          (v.desc ? '<p class="muted">' + esc(v.desc) + '</p>' : '') +
          '<p class="path" dir="ltr">' + esc(v.video) + '</p>' +
          '<div class="switch-row">' +
            '<span class="lbl">' + (on ? 'بيظهر للناس' : 'مش بيظهر للناس') + '</span>' +
            '<button class="switch" type="button" role="switch" aria-checked="' + on + '" data-toggle="' + esc(v.id) + '" aria-label="إظهار أو إخفاء: ' + esc(v.title) + '"></button>' +
          '</div>' +
          '<button class="del-btn" type="button" data-del="' + esc(v.id) + '">احذف من القائمة</button>' +
        '</div>' +
      '</article>';
    }).join('');

    $$('[data-toggle]', grid).forEach(function (btn) {
      btn.addEventListener('click', function () {
        var v = byId(btn.getAttribute('data-toggle'));
        if (!v) return;
        v.visible = v.visible === false ? true : false;
        markDirty();
        renderStats();
        renderGrid();
      });
    });
    $$('[data-del]', grid).forEach(function (btn) {
      btn.addEventListener('click', function () {
        var v = byId(btn.getAttribute('data-del'));
        if (!v) return;
        if (!window.confirm('تحذف «' + v.title + '» من قائمة الموقع؟ ملف الفيديو نفسه هيفضل في الريبو.')) return;
        state.data.videos = state.data.videos.filter(function (x) { return x.id !== v.id; });
        markDirty();
        renderStats();
        renderGrid();
      });
    });
  }

  function byId(id) {
    return state.data.videos.filter(function (v) { return v.id === id; })[0];
  }

  function markDirty() {
    state.dirty = true;
    setStatus($('#save-status'),
      state.mode === 'token'
        ? 'في تعديلات لسه ما اتحفظتش على الموقع. اضغط «حفظ على الموقع».'
        : 'في تعديلات محلية. الحفظ على الموقع المنشور محتاج الدخول بالتوكن، أو صدّر JSON وارفعه للريبو.',
      'warn');
  }

  function showPanel() {
    $('#gate').hidden = true;
    $('#panel').hidden = false;
    $('#logout').hidden = false;
    $('#mode-line').textContent = state.mode === 'token'
      ? 'داخل بالتوكن — الحفظ بينشر قرارك على الموقع على طول (GitHub Pages بياخد دقيقة تقريبًا عشان يحدّث).'
      : 'وضع معاينة وتصدير — التعديلات هنا محلية لحد ما تدخل بالتوكن أو ترفع ملف JSON للريبو.';
    $('#save-btn').disabled = state.mode !== 'token';
    renderStats();
    renderGrid();
  }

  /* ---------- login ---------- */
  $('#login-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var token = $('#token').value.trim();
    if (!token) return;
    var remember = !!($('#remember') && $('#remember').checked);
    state.token = token;
    state.mode = 'token';
    var btn = $('#login-btn');
    btn.disabled = true;
    setStatus($('#login-status'), 'بنتأكد من التوكن وبنجيب الفيديوهات…');
    loadCatalogue()
      .then(function (data) {
        state.data = data;
        persistToken(token, remember);
        $('#token').value = '';
        setStatus($('#login-status'), '');
        showPanel();
      })
      .catch(function (err) {
        state.token = '';
        state.mode = null;
        setStatus($('#login-status'), 'ما قدرناش ندخل: ' + err.message, 'err');
      })
      .then(function () { btn.disabled = false; });
  });

  $('#preview-btn').addEventListener('click', function () {
    state.mode = 'preview';
    setStatus($('#login-status'), 'بنجيب الفيديوهات…');
    loadCatalogue()
      .then(function (data) { state.data = data; setStatus($('#login-status'), ''); showPanel(); })
      .catch(function (err) { state.mode = null; setStatus($('#login-status'), err.message, 'err'); });
  });

  $('#logout').addEventListener('click', function () {
    forgetToken();
    state.token = ''; state.mode = null; state.data = null; state.sha = null; state.dirty = false;
    $('#token').value = '';
    $('#panel').hidden = true;
    $('#gate').hidden = false;
    $('#logout').hidden = true;
    setStatus($('#login-status'), 'خرجت، والتوكن اتمسح من الجهاز ده.', 'ok');
  });

  /* Resume automatically when a token is remembered on this device
     (localStorage) or still alive in this session (sessionStorage). */
  if (state.token) {
    state.mode = 'token';
    setStatus($('#login-status'), 'لقينا دخول محفوظ على الجهاز ده، بندخّلك على طول…');
    loadCatalogue()
      .then(function (data) { state.data = data; setStatus($('#login-status'), ''); showPanel(); })
      .catch(function () {
        forgetToken();
        state.token = ''; state.mode = null;
        setStatus($('#login-status'), 'الدخول المحفوظ ما بقاش صالح واتمسح من الجهاز. دخّل التوكن من جديد.', 'err');
      });
  }

  /* ---------- search + filter ---------- */
  $('#adm-q').addEventListener('input', function (e) {
    state.query = e.target.value;
    if (state.data) renderGrid();
  });
  $$('.chip').forEach(function (chip) {
    chip.addEventListener('click', function () {
      state.filter = chip.getAttribute('data-f');
      $$('.chip').forEach(function (c) { c.setAttribute('aria-pressed', String(c === chip)); });
      if (state.data) renderGrid();
    });
  });

  /* ---------- add video (hidden by default) ---------- */
  $('#add-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var f = new FormData(e.target);
    var title = String(f.get('title') || '').trim();
    var video = String(f.get('video') || '').trim();
    if (!title || !video) return;
    var base = video.split('/').pop().replace(/\.[a-z0-9]+$/i, '').replace(/[^a-zA-Z0-9_-]+/g, '-').toLowerCase() || 'video';
    var id = base, n = 2;
    while (byId(id)) { id = base + '-' + n; n++; }
    state.data.videos.push({
      id: id,
      section: String(f.get('section') || 'ugc'),
      title: title,
      desc: String(f.get('desc') || '').trim(),
      tags: String(f.get('tags') || '').trim(),
      badge: String(f.get('badge') || '').trim(),
      duration: String(f.get('duration') || '').trim(),
      video: video,
      poster: String(f.get('poster') || '').trim(),
      alt: title,
      download: '',
      visible: false
    });
    e.target.reset();
    markDirty();
    renderStats();
    renderGrid();
    setStatus($('#add-status'), 'اتضاف «' + title + '» مخفي. فعّل مفتاح الإظهار لما تقرر، وبعدين احفظ.', 'ok');
  });

  /* ---------- export / import ---------- */
  $('#export-btn').addEventListener('click', function () {
    var blob = new Blob([JSON.stringify(state.data, null, 2) + '\n'], { type: 'application/json' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'videos.json';
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
  });

  $('#import-file').addEventListener('change', function (e) {
    var file = e.target.files[0];
    if (!file) return;
    file.text().then(function (text) {
      var data = JSON.parse(text);
      if (!data || !Array.isArray(data.videos)) throw new Error('الملف مش بصيغة بيانات الفيديوهات.');
      state.data = data;
      markDirty();
      renderStats();
      renderGrid();
      setStatus($('#save-status'), 'استوردنا ' + data.videos.length + ' فيديو من الملف. راجع وبعدين احفظ.', 'warn');
    }).catch(function (err) {
      setStatus($('#save-status'), 'الاستيراد فشل: ' + err.message, 'err');
    });
    e.target.value = '';
  });

  /* ---------- save to the published site via GitHub ---------- */
  $('#save-btn').addEventListener('click', function () {
    if (state.mode !== 'token') return;
    var btn = $('#save-btn');
    btn.disabled = true;
    setStatus($('#save-status'), 'بنحفظ على الموقع…');

    /* Re-read the current sha first so a save never clobbers a newer edit. */
    fetch(API + '?ref=' + BRANCH, { headers: ghHeaders(), cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw new Error('GitHub رد بـ ' + r.status); return r.json(); })
      .then(function (j) {
        var remote = JSON.parse(b64decodeUtf8(j.content));
        if (j.sha !== state.sha && JSON.stringify(remote) !== JSON.stringify(state.data)) {
          state.sha = j.sha;
          throw new Error('في نسخة أحدث على GitHub من آخر مرة فتحت فيها. حدّث الصفحة وراجع تعديلاتك قبل الحفظ عشان ما نكتبش فوق شغل تاني.');
        }
        state.sha = j.sha;
        return fetch(API, {
          method: 'PUT',
          headers: Object.assign({ 'Content-Type': 'application/json' }, ghHeaders()),
          body: JSON.stringify({
            message: 'Update video visibility from admin',
            content: b64encodeUtf8(JSON.stringify(state.data, null, 2) + '\n'),
            sha: state.sha,
            branch: BRANCH
          })
        });
      })
      .then(function (r) {
        if (r.status === 401 || r.status === 403) throw new Error('التوكن مرفوض أو صلاحية Contents مش Read and write.');
        if (r.status === 409) throw new Error('حصل تعارض في النسخ. حدّث الصفحة وحاول تاني.');
        if (!r.ok) throw new Error('GitHub رد بـ ' + r.status);
        return r.json();
      })
      .then(function (j) {
        state.sha = j.content && j.content.sha;
        state.dirty = false;
        setStatus($('#save-status'), 'اتحفظ على الموقع ✅ GitHub Pages بيحدّث خلال دقيقة تقريبًا، وبعدها الزوار هيشوفوا قرارك.', 'ok');
      })
      .catch(function (err) {
        setStatus($('#save-status'), 'الحفظ فشل: ' + err.message, 'err');
      })
      .then(function () { btn.disabled = false; });
  });

  window.addEventListener('beforeunload', function (e) {
    if (state.dirty) { e.preventDefault(); e.returnValue = ''; }
  });
})();

/*
 * Cobalt settings: accent color, wallpaper, snow, and how games open.
 * Loaded in <head> so the theme is applied before first paint (no flash).
 * Everything is stored in this browser's localStorage under "cobalt.settings".
 */
(function cobaltSettings() {
  'use strict';

  var KEY = 'cobalt.settings';
  var DEFAULTS = { accent: '#7aa2f7', snow: true, blank: true, wall: 'default', wallData: '', blur: 8, dim: 35 };
  var ACCENTS = ['#7aa2f7', '#7dcfff', '#9ece6a', '#e0af68', '#ff9e64', '#f7768e', '#bb9af7', '#d6d6d6'];
  var GRADIENTS = {
    midnight: 'linear-gradient(160deg, #0b0b0b 0%, #14213d 100%)',
    dusk: 'linear-gradient(160deg, #0b0b0b 0%, #2a1b3d 100%)',
    forest: 'linear-gradient(160deg, #0b0b0b 0%, #12261c 100%)'
  };

  function load() {
    var s = {};
    try { s = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { s = {}; }
    var out = {};
    for (var k in DEFAULTS) out[k] = (s[k] === undefined || typeof s[k] !== typeof DEFAULTS[k]) ? DEFAULTS[k] : s[k];
    if (!/^#[0-9a-f]{6}$/i.test(out.accent)) out.accent = DEFAULTS.accent;
    return out;
  }
  var S = load();

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(S)); return true; } catch (e) { return false; }
  }

  function apply() {
    var r = document.documentElement;
    r.style.setProperty('--accent', S.accent);
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', S.accent);
    r.classList.toggle('no-snow', !S.snow);

    if (S.wall === 'none') r.style.setProperty('--wall', 'none');
    else if (GRADIENTS[S.wall]) r.style.setProperty('--wall', GRADIENTS[S.wall]);
    else if (S.wall === 'custom' && S.wallData) r.style.setProperty('--wall', 'url("' + S.wallData + '")');
    else r.style.removeProperty('--wall'); // back to the bundled photo

    r.style.setProperty('--wall-blur', S.blur + 'px');
    r.style.setProperty('--wall-dim', String(S.dim / 100));
  }

  // other scripts (launch.js) read settings through this
  window.cobaltSettings = { get: function (k) { return S[k]; } };
  apply();

  /* ---------- settings tab UI ---------- */

  function build() {
    var root = document.getElementById('settingsRoot');
    if (!root) return;

    root.innerHTML =
      '<div class="section-head"><div class="section-label">Appearance</div></div>' +
      '<div class="don-list">' +
        '<div class="set-row"><span class="set-k">accent</span><span class="set-v"><span id="setSwatches" class="wb-cols"></span> <input type="color" id="setAccent" aria-label="custom accent color"></span></div>' +
        '<div class="set-row"><span class="set-k">wallpaper</span><span class="set-v" id="setWall"></span></div>' +
        '<div class="set-row"><span class="set-k">blur</span><span class="set-v"><input type="range" id="setBlur" min="0" max="20" step="1"> <span class="dim" id="setBlurV"></span></span></div>' +
        '<div class="set-row"><span class="set-k">dim</span><span class="set-v"><input type="range" id="setDim" min="0" max="80" step="1"> <span class="dim" id="setDimV"></span></span></div>' +
      '</div>' +
      '<div class="section-head" style="margin-top:28px"><div class="section-label">Behavior</div></div>' +
      '<div class="don-list">' +
        '<div class="set-row"><span class="set-k">snow</span><span class="set-v" id="setSnow"></span></div>' +
        '<div class="set-row"><span class="set-k">open games in</span><span class="set-v" id="setBlank"></span></div>' +
      '</div>' +
      '<p class="note" id="setMsg" style="margin-top:12px"></p>' +
      '<div class="app-row" style="justify-content:flex-start"><button type="button" class="pill" id="setReset">reset to defaults</button></div>' +
      '<input type="file" id="setFile" accept="image/*" hidden>';

    var $ = function (id) { return root.querySelector('#' + id); };
    var msg = $('setMsg');
    var say = function (t) { msg.textContent = t || ''; };

    function pills(host, items, isActive, onPick) {
      host.innerHTML = '';
      items.forEach(function (it) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'pill' + (isActive(it.v) ? ' active' : '');
        b.textContent = it.t;
        b.addEventListener('click', function () { onPick(it.v); });
        host.appendChild(b);
      });
    }

    function commit() {
      if (!save()) say('could not save: browser storage is full or blocked');
      apply();
      sync();
    }

    function sync() {
      // accent swatches
      var sw = $('setSwatches');
      sw.innerHTML = '';
      ACCENTS.forEach(function (c) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'sw' + (c.toLowerCase() === S.accent.toLowerCase() ? ' active' : '');
        b.style.background = c;
        b.setAttribute('aria-label', 'accent ' + c);
        b.addEventListener('click', function () { S.accent = c; say(''); commit(); });
        sw.appendChild(b);
      });
      $('setAccent').value = S.accent;

      // wallpaper
      var walls = [
        { v: 'default', t: 'default' }, { v: 'none', t: 'solid' },
        { v: 'midnight', t: 'midnight' }, { v: 'dusk', t: 'dusk' }, { v: 'forest', t: 'forest' }
      ];
      if (S.wallData) walls.push({ v: 'custom', t: 'custom' });
      pills($('setWall'), walls, function (v) { return S.wall === v; }, function (v) { S.wall = v; say(''); commit(); });
      var up = document.createElement('button');
      up.type = 'button'; up.className = 'pill'; up.textContent = 'upload';
      up.addEventListener('click', function () { $('setFile').click(); });
      $('setWall').appendChild(up);

      $('setBlur').value = S.blur; $('setBlurV').textContent = S.blur + 'px';
      $('setDim').value = S.dim; $('setDimV').textContent = S.dim + '%';

      pills($('setSnow'), [{ v: true, t: 'on' }, { v: false, t: 'off' }],
        function (v) { return S.snow === v; }, function (v) { S.snow = v; commit(); });
      pills($('setBlank'), [{ v: true, t: 'about:blank tab' }, { v: false, t: 'normal tab' }],
        function (v) { return S.blank === v; }, function (v) { S.blank = v; commit(); });
    }

    $('setAccent').addEventListener('input', function (e) { S.accent = e.target.value; apply(); });
    $('setAccent').addEventListener('change', function () { say(''); commit(); });
    $('setBlur').addEventListener('input', function (e) { S.blur = +e.target.value; $('setBlurV').textContent = S.blur + 'px'; apply(); });
    $('setBlur').addEventListener('change', commit);
    $('setDim').addEventListener('input', function (e) { S.dim = +e.target.value; $('setDimV').textContent = S.dim + '%'; apply(); });
    $('setDim').addEventListener('change', commit);

    // custom wallpaper: shrink to 1920px wide JPEG so it fits in localStorage
    $('setFile').addEventListener('change', function (e) {
      var f = e.target.files && e.target.files[0];
      e.target.value = '';
      if (!f) return;
      var reader = new FileReader();
      reader.onerror = function () { say('could not read that file'); };
      reader.onload = function () {
        var img = new Image();
        img.onerror = function () { say('that file is not a usable image'); };
        img.onload = function () {
          var scale = Math.min(1, 1920 / img.width);
          var c = document.createElement('canvas');
          c.width = Math.max(1, Math.round(img.width * scale));
          c.height = Math.max(1, Math.round(img.height * scale));
          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
          var prev = { wall: S.wall, wallData: S.wallData };
          S.wallData = c.toDataURL('image/jpeg', 0.8);
          S.wall = 'custom';
          if (!save()) {
            S.wall = prev.wall; S.wallData = prev.wallData;
            say('image is too big for browser storage, try a smaller one');
          } else say('wallpaper saved in this browser only');
          apply(); sync();
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(f);
    });

    $('setReset').addEventListener('click', function () {
      for (var k in DEFAULTS) S[k] = DEFAULTS[k];
      say('reset');
      commit();
    });

    sync();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', build);
  else build();
})();

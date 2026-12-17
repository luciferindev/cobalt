/*
 * Cobalt apps: calculator, notepad, timer, color picker, whiteboard, password generator.
 * Everything runs locally. No network, no dependencies.
 */
(function cobaltApps() {
  'use strict';

  const grid = document.getElementById('appGrid');
  if (!grid) return;

  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  };

  async function copyText(text, btn) {
    try { await navigator.clipboard.writeText(text); }
    catch (e) {
      const t = document.createElement('textarea');
      t.value = text; document.body.appendChild(t); t.select();
      try { document.execCommand('copy'); } catch (e2) {}
      t.remove();
    }
    if (btn) { const o = btn.textContent; btn.textContent = 'copied'; setTimeout(() => { btn.textContent = o; }, 900); }
  }

  function el(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  /* ───────────── calculator ───────────── */

  let degMode = true;

  function calcEval(src) {
    const s = src.toLowerCase().replace(/\s+/g, '')
      .replace(/\u00d7/g, '*').replace(/\u00f7/g, '/').replace(/\u03c0/g, 'pi');
    let i = 0;
    const fail = (m) => { throw new Error(m); };
    const toRad = (x) => degMode ? x * Math.PI / 180 : x;
    const fromRad = (x) => degMode ? x * 180 / Math.PI : x;
    const FN = {
      sin: x => Math.sin(toRad(x)), cos: x => Math.cos(toRad(x)), tan: x => Math.tan(toRad(x)),
      asin: x => fromRad(Math.asin(x)), acos: x => fromRad(Math.acos(x)), atan: x => fromRad(Math.atan(x)),
      ln: Math.log, log: Math.log10, sqrt: Math.sqrt, abs: Math.abs, exp: Math.exp,
      floor: Math.floor, ceil: Math.ceil, round: Math.round
    };
    const CONST = { pi: Math.PI, e: Math.E, ans: lastAns };

    function expr() {
      let v = term();
      while (s[i] === '+' || s[i] === '-') { const op = s[i++]; const r = term(); v = op === '+' ? v + r : v - r; }
      return v;
    }
    function term() {
      let v = unary();
      for (;;) {
        const c = s[i];
        if (c === '*' || c === '/' || c === '%') {
          i++; const r = unary();
          v = c === '*' ? v * r : c === '/' ? v / r : v % r;
        } else if (c === '(' || (c !== undefined && /[a-z]/.test(c))) {
          v = v * unary(); // implicit multiplication: 2(3), 2pi
        } else break;
      }
      return v;
    }
    function unary() {
      if (s[i] === '-') { i++; return -unary(); }
      if (s[i] === '+') { i++; return unary(); }
      return power();
    }
    function power() {
      const base = primary();
      if (s[i] === '^') { i++; return Math.pow(base, unary()); }
      return base;
    }
    function primary() {
      const rest = s.slice(i);
      let m = /^(\d+\.?\d*|\.\d+)(e[+-]?\d+)?/.exec(rest);
      if (m) { i += m[0].length; return parseFloat(m[0]); }
      if (s[i] === '(') {
        i++; const v = expr();
        if (s[i] !== ')') fail('missing )');
        i++; return v;
      }
      m = /^[a-z]+/.exec(rest);
      if (m) {
        const name = m[0];
        if (FN[name]) {
          i += name.length;
          if (s[i] !== '(') fail('missing (');
          i++; const v = expr();
          if (s[i] !== ')') fail('missing )');
          i++; return FN[name](v);
        }
        if (name in CONST) { i += name.length; return CONST[name]; }
        fail('unknown: ' + name);
      }
      fail('unexpected ' + (s[i] || 'end'));
    }

    if (!s) fail('empty');
    const out = expr();
    if (i < s.length) fail('unexpected ' + s[i]);
    return out;
  }

  let lastAns = 0;
  const fmtNum = (x) => {
    if (!isFinite(x)) throw new Error('not finite');
    return String(parseFloat(x.toPrecision(12)));
  };

  function buildCalc(root) {
    root.innerHTML =
      '<input class="in calc-in" id="cIn" placeholder="2*(3+4)^2" autocomplete="off" spellcheck="false" aria-label="expression">' +
      '<div class="calc-out" id="cOut" aria-live="polite">0</div>' +
      '<div class="keys" id="cKeys"></div>' +
      '<div class="calc-hist" id="cHist"></div>';
    const inp = root.querySelector('#cIn');
    const out = root.querySelector('#cOut');
    const keys = root.querySelector('#cKeys');
    const histEl = root.querySelector('#cHist');

    let hist = [];
    try { hist = JSON.parse(store.get('cobalt.calc.hist', '[]')); if (!Array.isArray(hist)) hist = []; } catch (e) { hist = []; }

    function renderHist() {
      histEl.innerHTML = '';
      hist.slice(0, 12).forEach(h => {
        const row = el('button', 'calc-h', h.e + ' = ' + h.r);
        row.type = 'button';
        row.addEventListener('click', () => { inp.value = h.r; preview(); inp.focus(); });
        histEl.appendChild(row);
      });
    }

    function preview() {
      try { out.textContent = fmtNum(calcEval(inp.value)); out.classList.remove('err'); }
      catch (e) { out.textContent = inp.value.trim() ? '...' : '0'; out.classList.remove('err'); }
    }
    function commit() {
      const expText = inp.value.trim();
      if (!expText) return;
      try {
        const r = fmtNum(calcEval(expText));
        lastAns = parseFloat(r);
        hist.unshift({ e: expText, r });
        hist = hist.slice(0, 20);
        store.set('cobalt.calc.hist', JSON.stringify(hist));
        out.textContent = r; out.classList.remove('err');
        inp.value = r;
        renderHist();
      } catch (e) {
        out.textContent = 'error: ' + e.message; out.classList.add('err');
      }
    }
    function insert(t) {
      const a = inp.selectionStart == null ? inp.value.length : inp.selectionStart;
      const b = inp.selectionEnd == null ? a : inp.selectionEnd;
      inp.value = inp.value.slice(0, a) + t + inp.value.slice(b);
      const p = a + t.length;
      inp.setSelectionRange(p, p);
      preview(); inp.focus();
    }

    const layout = [
      'sin(', 'cos(', 'tan(', 'ln(', 'log(', 'sqrt(',
      '(', ')', '^', 'pi', 'e', '%',
      '7', '8', '9', '/', 'C', '\u232b',
      '4', '5', '6', '*', 'deg', 'ans',
      '1', '2', '3', '-', '0', '.',
      '+', '='
    ];
    let degBtn = null;
    layout.forEach(k => {
      const b = el('button', 'key' + (k === '=' ? ' key-wide' : ''), k === 'deg' ? (degMode ? 'deg' : 'rad') : k);
      b.type = 'button';
      if (k === 'deg') degBtn = b;
      b.addEventListener('click', () => {
        if (k === 'C') { inp.value = ''; preview(); inp.focus(); }
        else if (k === '\u232b') { inp.value = inp.value.slice(0, -1); preview(); inp.focus(); }
        else if (k === '=') commit();
        else if (k === 'deg') { degMode = !degMode; degBtn.textContent = degMode ? 'deg' : 'rad'; preview(); }
        else if (k === 'ans') insert('ans');
        else insert(k);
      });
      keys.appendChild(b);
    });

    inp.addEventListener('input', preview);
    inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); commit(); } });
    renderHist();
    setTimeout(() => inp.focus(), 0);
  }

  /* ───────────── notepad ───────────── */

  function buildNotes(root) {
    root.innerHTML =
      '<textarea class="in note-ta" id="nTa" spellcheck="false" placeholder="type something. it saves automatically."></textarea>' +
      '<div class="app-row"><span class="dim" id="nInfo"></span><span><button type="button" class="pill" id="nDl">download</button> <button type="button" class="pill" id="nClr">clear</button></span></div>';
    const ta = root.querySelector('#nTa');
    const info = root.querySelector('#nInfo');
    ta.value = store.get('cobalt.notes', '');
    const upd = () => {
      const words = ta.value.trim() ? ta.value.trim().split(/\s+/).length : 0;
      info.textContent = ta.value.length + ' chars, ' + words + ' words';
    };
    ta.addEventListener('input', () => { store.set('cobalt.notes', ta.value); upd(); });
    root.querySelector('#nDl').addEventListener('click', () => {
      const url = URL.createObjectURL(new Blob([ta.value], { type: 'text/plain' }));
      const a = document.createElement('a');
      a.href = url; a.download = 'cobalt-notes.txt';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    });
    root.querySelector('#nClr').addEventListener('click', () => {
      if (ta.value && !confirm('Clear all notes?')) return;
      ta.value = ''; store.set('cobalt.notes', ''); upd();
    });
    upd();
    setTimeout(() => ta.focus(), 0);
  }

  /* ───────────── timer / stopwatch ───────────── */

  const T = {
    mode: 'countdown',
    cdTotal: 5 * 60 * 1000, cdLeft: 5 * 60 * 1000, cdEnd: 0, cdRunning: false,
    swStart: 0, swBase: 0, swRunning: false, laps: [],
    ui: null
  };

  const pad = (n, w = 2) => String(n).padStart(w, '0');
  function fmtClock(ms, tenths) {
    ms = Math.max(0, ms);
    const t = Math.floor(ms / 100) % 10;
    const total = Math.floor(ms / 1000);
    const h = Math.floor(total / 3600), m = Math.floor(total / 60) % 60, s = total % 60;
    return (h ? pad(h) + ':' : '') + pad(m) + ':' + pad(s) + (tenths ? '.' + t : '');
  }
  const cdNow = () => T.cdRunning ? Math.max(0, T.cdEnd - performance.now()) : T.cdLeft;
  const swNow = () => T.swRunning ? T.swBase + (performance.now() - T.swStart) : T.swBase;

  function beep() {
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      const ctx = new Ctx();
      [0, 0.25, 0.5].forEach(d => {
        const o = ctx.createOscillator(), g = ctx.createGain();
        o.frequency.value = 880; o.connect(g); g.connect(ctx.destination);
        g.gain.setValueAtTime(0.15, ctx.currentTime + d);
        g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + d + 0.2);
        o.start(ctx.currentTime + d); o.stop(ctx.currentTime + d + 0.22);
      });
      setTimeout(() => ctx.close(), 1500);
    } catch (e) {}
  }

  // one ticker for the whole page so a countdown still finishes with the window closed
  setInterval(() => {
    if (T.cdRunning && performance.now() >= T.cdEnd) {
      T.cdRunning = false; T.cdLeft = 0;
      beep();
    }
    if (T.ui) T.ui.render();
  }, 100);

  function buildTimer(root) {
    root.innerHTML =
      '<div class="pills tabs"><button type="button" class="pill" data-m="countdown">countdown</button><button type="button" class="pill" data-m="stopwatch">stopwatch</button></div>' +
      '<div class="clock" id="tClock">00:00</div>' +
      '<div class="app-row center" id="tSet"><label class="dim">min <input class="in num" id="tMin" type="number" min="0" max="999" value="5"></label> <label class="dim">sec <input class="in num" id="tSec" type="number" min="0" max="59" value="0"></label></div>' +
      '<div class="app-row center"><button type="button" class="pill" id="tGo">start</button> <button type="button" class="pill" id="tLap">lap</button> <button type="button" class="pill" id="tReset">reset</button></div>' +
      '<div class="calc-hist" id="tLaps"></div>';
    const q = (s) => root.querySelector(s);
    const clock = q('#tClock'), setRow = q('#tSet'), go = q('#tGo'), lap = q('#tLap'), reset = q('#tReset'), laps = q('#tLaps');
    const minI = q('#tMin'), secI = q('#tSec');
    const tabs = root.querySelectorAll('[data-m]');

    function render() {
      tabs.forEach(t => t.classList.toggle('active', t.dataset.m === T.mode));
      const cd = T.mode === 'countdown';
      setRow.style.display = cd && !T.cdRunning && T.cdLeft === T.cdTotal ? '' : 'none';
      lap.style.display = cd ? 'none' : '';
      clock.textContent = cd ? fmtClock(Math.ceil(cdNow() / 1000) * 1000, false) : fmtClock(swNow(), true);
      clock.classList.toggle('done', cd && !T.cdRunning && T.cdLeft === 0);
      go.textContent = (cd ? T.cdRunning : T.swRunning) ? 'pause' : 'start';
      const want = T.mode === 'stopwatch' ? T.laps.map((l, i) => '#' + (T.laps.length - i) + '  ' + l).join('\n') : '';
      if (laps.dataset.v !== want) {
        laps.dataset.v = want; laps.innerHTML = '';
        if (want) T.laps.forEach((l, i) => laps.appendChild(el('div', 'calc-h static', '#' + (T.laps.length - i) + '  ' + l)));
      }
    }
    T.ui = { render };

    tabs.forEach(t => t.addEventListener('click', () => { T.mode = t.dataset.m; render(); }));
    const readSet = () => {
      const m = Math.max(0, Math.min(999, parseInt(minI.value, 10) || 0));
      const s = Math.max(0, Math.min(59, parseInt(secI.value, 10) || 0));
      return (m * 60 + s) * 1000;
    };
    [minI, secI].forEach(i => i.addEventListener('input', () => {
      if (T.cdRunning) return;
      T.cdTotal = T.cdLeft = readSet(); render();
    }));
    go.addEventListener('click', () => {
      if (T.mode === 'countdown') {
        if (T.cdRunning) { T.cdLeft = Math.max(0, T.cdEnd - performance.now()); T.cdRunning = false; }
        else {
          if (T.cdLeft <= 0) T.cdLeft = T.cdTotal = readSet();
          if (T.cdLeft <= 0) return;
          T.cdEnd = performance.now() + T.cdLeft; T.cdRunning = true;
          // some browsers only allow audio after a gesture; touch the context now
          try { const C = window.AudioContext || window.webkitAudioContext; new C().close(); } catch (e) {}
        }
      } else if (T.swRunning) { T.swBase = swNow(); T.swRunning = false; }
      else { T.swStart = performance.now(); T.swRunning = true; }
      render();
    });
    lap.addEventListener('click', () => { if (T.swRunning || T.swBase) { T.laps.unshift(fmtClock(swNow(), true)); render(); } });
    reset.addEventListener('click', () => {
      if (T.mode === 'countdown') { T.cdRunning = false; T.cdLeft = T.cdTotal = readSet(); }
      else { T.swRunning = false; T.swBase = 0; T.laps = []; }
      render();
    });
    // reflect saved state in the inputs
    const secs = Math.round(T.cdTotal / 1000);
    minI.value = Math.floor(secs / 60); secI.value = secs % 60;
    render();
  }

  /* ───────────── color picker ───────────── */

  function hexToRgb(h) {
    h = h.replace('#', '');
    if (h.length === 3) h = h.split('').map(c => c + c).join('');
    if (!/^[0-9a-f]{6}$/i.test(h)) return null;
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
  }
  function rgbToHsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
    let h = 0, s = 0; const l = (mx + mn) / 2;
    if (d) {
      s = d / (1 - Math.abs(2 * l - 1));
      if (mx === r) h = ((g - b) / d) % 6; else if (mx === g) h = (b - r) / d + 2; else h = (r - g) / d + 4;
      h *= 60; if (h < 0) h += 360;
    }
    return [Math.round(h), Math.round(s * 100), Math.round(l * 100)];
  }

  function buildColor(root) {
    root.innerHTML =
      '<div class="cp-top"><input type="color" id="cpIn" value="#7aa2f7" aria-label="pick a color"><div class="cp-sw" id="cpSw"></div></div>' +
      '<div class="app-row"><label class="dim">hex <input class="in" id="cpHex" value="#7aa2f7" maxlength="7" spellcheck="false"></label></div>' +
      '<div class="cp-rows" id="cpRows"></div>';
    const pick = root.querySelector('#cpIn'), hex = root.querySelector('#cpHex'), sw = root.querySelector('#cpSw'), rows = root.querySelector('#cpRows');

    function show(h) {
      const rgb = hexToRgb(h);
      if (!rgb) return;
      const full = '#' + rgb.map(v => pad(v.toString(16))).join('');
      const [H, S, L] = rgbToHsl(rgb[0], rgb[1], rgb[2]);
      sw.style.background = full;
      pick.value = full;
      rows.innerHTML = '';
      [['hex', full], ['rgb', 'rgb(' + rgb.join(', ') + ')'], ['hsl', 'hsl(' + H + ', ' + S + '%, ' + L + '%)']].forEach(([k, v]) => {
        const r = el('div', 'cp-row');
        r.appendChild(el('span', 'dim', k));
        r.appendChild(el('code', null, v));
        const b = el('button', 'pill', 'copy'); b.type = 'button';
        b.addEventListener('click', () => copyText(v, b));
        r.appendChild(b);
        rows.appendChild(r);
      });
    }
    pick.addEventListener('input', () => { hex.value = pick.value; show(pick.value); });
    hex.addEventListener('input', () => { const v = hex.value.trim(); show(v[0] === '#' ? v : '#' + v); });
    show('#7aa2f7');
  }

  /* ───────────── whiteboard ───────────── */

  let wbData = null;

  function buildBoard(root) {
    const BG = '#0b0b0b';
    root.innerHTML =
      '<div class="app-row wb-tools">' +
        '<span><button type="button" class="pill active" id="wbPen">pen</button> <button type="button" class="pill" id="wbEr">eraser</button></span>' +
        '<span id="wbCols" class="wb-cols"></span>' +
        '<label class="dim">size <input type="range" id="wbSize" min="1" max="30" value="3"></label>' +
        '<span><button type="button" class="pill" id="wbClr">clear</button> <button type="button" class="pill" id="wbSave">save png</button></span>' +
      '</div>' +
      '<canvas id="wb" width="760" height="420" aria-label="whiteboard"></canvas>';
    const cv = root.querySelector('#wb'), ctx = cv.getContext('2d');
    ctx.fillStyle = BG; ctx.fillRect(0, 0, cv.width, cv.height);
    if (wbData) { const im = new Image(); im.onload = () => ctx.drawImage(im, 0, 0); im.src = wbData; }
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';

    let color = '#d6d6d6', erase = false, drawing = false, lx = 0, ly = 0;
    const size = root.querySelector('#wbSize');
    const pen = root.querySelector('#wbPen'), er = root.querySelector('#wbEr');
    const cols = root.querySelector('#wbCols');
    const setTool = (e) => { erase = e; pen.classList.toggle('active', !e); er.classList.toggle('active', e); };
    pen.addEventListener('click', () => setTool(false));
    er.addEventListener('click', () => setTool(true));

    ['#d6d6d6', '#7aa2f7', '#9ece6a', '#f7768e', '#e0af68', '#bb9af7'].forEach(c => {
      const b = el('button', 'sw' + (c === color ? ' active' : '')); b.type = 'button';
      b.style.background = c; b.setAttribute('aria-label', 'color ' + c);
      b.addEventListener('click', () => {
        color = c; setTool(false);
        cols.querySelectorAll('.sw').forEach(x => x.classList.toggle('active', x === b));
      });
      cols.appendChild(b);
    });

    function pos(e) {
      const r = cv.getBoundingClientRect();
      return [(e.clientX - r.left) * cv.width / r.width, (e.clientY - r.top) * cv.height / r.height];
    }
    cv.addEventListener('pointerdown', (e) => {
      drawing = true; cv.setPointerCapture(e.pointerId);
      [lx, ly] = pos(e);
      ctx.strokeStyle = ctx.fillStyle = erase ? BG : color;
      ctx.lineWidth = erase ? +size.value * 3 : +size.value;
      ctx.beginPath(); ctx.arc(lx, ly, ctx.lineWidth / 2, 0, Math.PI * 2); ctx.fill();
    });
    cv.addEventListener('pointermove', (e) => {
      if (!drawing) return;
      const [x, y] = pos(e);
      ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(x, y); ctx.stroke();
      lx = x; ly = y;
    });
    const end = () => { drawing = false; };
    cv.addEventListener('pointerup', end);
    cv.addEventListener('pointercancel', end);

    root.querySelector('#wbClr').addEventListener('click', () => {
      ctx.fillStyle = BG; ctx.fillRect(0, 0, cv.width, cv.height);
    });
    root.querySelector('#wbSave').addEventListener('click', () => {
      const a = document.createElement('a');
      a.href = cv.toDataURL('image/png'); a.download = 'cobalt-board.png';
      document.body.appendChild(a); a.click(); a.remove();
    });
    root._save = () => { wbData = cv.toDataURL('image/png'); };
  }

  /* ───────────── password generator ───────────── */

  function randInt(n) {
    const lim = Math.floor(0x100000000 / n) * n;
    const a = new Uint32Array(1);
    do { crypto.getRandomValues(a); } while (a[0] >= lim);
    return a[0] % n;
  }

  function buildPass(root) {
    root.innerHTML =
      '<div class="pw-out"><code id="pwOut"></code><button type="button" class="pill" id="pwCopy">copy</button></div>' +
      '<div class="app-row"><label class="dim">length <span id="pwLenV">20</span> <input type="range" id="pwLen" min="6" max="64" value="20"></label></div>' +
      '<div class="app-row wrap">' +
        '<label><input type="checkbox" id="pwU" checked> A-Z</label>' +
        '<label><input type="checkbox" id="pwL" checked> a-z</label>' +
        '<label><input type="checkbox" id="pwD" checked> 0-9</label>' +
        '<label><input type="checkbox" id="pwS" checked> symbols</label>' +
        '<label><input type="checkbox" id="pwX"> no lookalikes</label>' +
      '</div>' +
      '<div class="app-row"><span class="dim" id="pwInfo"></span><button type="button" class="pill" id="pwGen">regenerate</button></div>';
    const q = (s) => root.querySelector(s);
    const out = q('#pwOut'), len = q('#pwLen'), lenV = q('#pwLenV'), info = q('#pwInfo');

    function gen() {
      const lookalike = q('#pwX').checked ? /[O0Il1|]/g : null;
      const strip = (s) => lookalike ? s.replace(lookalike, '') : s;
      const sets = [];
      if (q('#pwU').checked) sets.push(strip('ABCDEFGHIJKLMNOPQRSTUVWXYZ'));
      if (q('#pwL').checked) sets.push(strip('abcdefghijklmnopqrstuvwxyz'));
      if (q('#pwD').checked) sets.push(strip('0123456789'));
      if (q('#pwS').checked) sets.push('!@#$%^&*()-_=+[]{};:,.?');
      lenV.textContent = len.value;
      if (!sets.length) { out.textContent = ''; info.textContent = 'pick at least one set'; return; }
      const n = +len.value, pool = sets.join('');
      const chars = sets.map(s => s[randInt(s.length)]);          // one from each chosen set
      while (chars.length < n) chars.push(pool[randInt(pool.length)]);
      for (let i = chars.length - 1; i > 0; i--) { const j = randInt(i + 1); [chars[i], chars[j]] = [chars[j], chars[i]]; }
      out.textContent = chars.slice(0, n).join('');
      const bits = Math.round(n * Math.log2(pool.length));
      info.textContent = '~' + bits + ' bits, ' + (bits < 50 ? 'weak' : bits < 80 ? 'ok' : bits < 110 ? 'strong' : 'very strong');
    }
    root.querySelectorAll('input').forEach(i => i.addEventListener('input', gen));
    q('#pwGen').addEventListener('click', gen);
    const cb = q('#pwCopy');
    cb.addEventListener('click', () => copyText(out.textContent, cb));
    gen();
  }

  /* ───────────── shell: tiles + modal ───────────── */

  const APPS = [
    { id: 'calc', name: 'Calculator', desc: 'Scientific calculator with history', build: buildCalc },
    { id: 'notes', name: 'Notepad', desc: 'Quick text editor, saves as you type', build: buildNotes },
    { id: 'timer', name: 'Timer', desc: 'Countdown and stopwatch', build: buildTimer, onClose() { T.ui = null; } },
    { id: 'color', name: 'Color Picker', desc: 'Pick colors, copy hex, RGB or HSL', build: buildColor },
    { id: 'board', name: 'Whiteboard', desc: 'Draw and sketch freely', build: buildBoard, wide: true },
    { id: 'passgen', name: 'Password Gen', desc: 'Random passwords, made in your browser', build: buildPass }
  ];

  const modal = el('div', 'modal');
  modal.innerHTML =
    '<div class="modal-box" role="dialog" aria-modal="true">' +
      '<div class="modal-bar"><span class="modal-title"></span><button type="button" class="pill" id="mClose">close</button></div>' +
      '<div class="modal-body"></div>' +
    '</div>';
  document.body.appendChild(modal);
  const box = modal.querySelector('.modal-box'), title = modal.querySelector('.modal-title'), mbody = modal.querySelector('.modal-body');
  let current = null, opener = null;

  function openApp(app, from) {
    if (current) closeApp();
    current = app; opener = from || null;
    title.innerHTML = '';
    const h = el('span', 'host', 'cobalt'); const p = el('span', 'path', '~/apps/' + app.id);
    title.append(h, document.createTextNode(' :: '), p);
    box.classList.toggle('wide', !!app.wide);
    mbody.innerHTML = '';
    app.build(mbody);
    modal.classList.add('open');
  }
  function closeApp() {
    if (!current) return;
    if (mbody._save) mbody._save();
    if (current.onClose) current.onClose();
    mbody._save = null;
    modal.classList.remove('open');
    mbody.innerHTML = '';
    current = null;
    if (opener) { opener.focus(); opener = null; }
  }
  modal.addEventListener('mousedown', (e) => { if (e.target === modal) closeApp(); });
  modal.querySelector('#mClose').addEventListener('click', closeApp);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && current) closeApp(); });

  grid.innerHTML = '';
  APPS.forEach(a => {
    const tile = el('div', 'app-tile');
    tile.tabIndex = 0; tile.setAttribute('role', 'button');
    tile.appendChild(el('h3', null, a.name));
    tile.appendChild(el('p', null, a.desc));
    tile.addEventListener('click', () => openApp(a, tile));
    tile.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openApp(a, tile); } });
    grid.appendChild(tile);
  });
})();

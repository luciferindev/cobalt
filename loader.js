/* ═══ cobalt loader ═══
   Preloads game thumbnails + core assets with spinning ASCII logo */

(function () {
  'use strict';

  /* ── character ramp (dark → bright) ── */
  const RAMP = ' .,:;i1tfLCG08@';

  /* ── build DOM ── */
  const overlay = document.createElement('div');
  overlay.id = 'cobalt-loader';
  overlay.innerHTML = `
    <div class="ld-spin-wrap">
      <pre class="ld-ascii" id="ldAscii"></pre>
    </div>
    <div class="ld-bar-wrap">
      <div class="ld-bar-track">
        <div class="ld-bar-fill" id="ldFill"></div>
      </div>
      <span class="ld-pct" id="ldPct">0%</span>
    </div>
    <button class="ld-skip" id="ldSkip">[ skip loading ]</button>
    <p class="ld-asset" id="ldAsset">Loading....</p>
  `;
  document.body.prepend(overlay);

  /* ── styles ── */
  const style = document.createElement('style');
  style.textContent = `
    #cobalt-loader {
      position: fixed; inset: 0; z-index: 99999;
      background: #000;
      display: flex; flex-direction: column;
      align-items: center; justify-content: center;
      font-family: ui-monospace, "JetBrains Mono", "Courier New", monospace;
      transition: opacity .4s ease;
    }
    #cobalt-loader.done { opacity: 0; pointer-events: none; }

    .ld-spin-wrap {
      perspective: 600px;
      margin-bottom: 32px;
    }
    .ld-ascii {
      font-size: clamp(5px, 1.1vw, 9px);
      line-height: 1.05;
      letter-spacing: 0.05em;
      text-align: center;
      animation: ld-rotate 4s ease-in-out infinite;
      transform-style: preserve-3d;
      backface-visibility: hidden;
      white-space: pre;
    }
    @keyframes ld-rotate {
      0%   { transform: rotateY(0deg); }
      25%  { transform: rotateY(35deg); }
      50%  { transform: rotateY(0deg); }
      75%  { transform: rotateY(-35deg); }
      100% { transform: rotateY(0deg); }
    }

    .ld-bar-wrap {
      width: min(560px, 80vw);
      position: relative;
    }
    .ld-bar-track {
      height: 22px;
      border: 1px solid #3b82f6;
      background: transparent;
    }
    .ld-bar-fill {
      height: 100%;
      width: 0%;
      background: #3b82f6;
      transition: width .15s linear;
    }
    .ld-pct {
      position: absolute;
      top: -22px; right: 0;
      color: #3b82f6;
      font-size: 13px;
    }
    .ld-skip {
      margin-top: 20px;
      background: none; border: none;
      color: #555; font-family: inherit;
      font-size: 13px; cursor: pointer;
      transition: color .2s;
    }
    .ld-skip:hover { color: #888; }
    .ld-asset {
      margin-top: 14px;
      color: #3b82f6;
      font-size: 12px;
      max-width: 80vw;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
  `;
  document.head.appendChild(style);

  /* ── convert image to colored ASCII ── */
  function imageToAscii(img, cols) {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    const aspect = img.height / img.width;
    /* font chars are ~2x tall as wide, compensate */
    const rows = Math.round(cols * aspect * 0.48);
    canvas.width = cols;
    canvas.height = rows;
    ctx.drawImage(img, 0, 0, cols, rows);
    const data = ctx.getImageData(0, 0, cols, rows).data;

    let html = '';
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const idx = (y * cols + x) * 4;
        const r = data[idx], g = data[idx + 1], b = data[idx + 2], a = data[idx + 3];
        if (a < 30) {
          html += ' ';
          continue;
        }
        const brightness = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
        const ci = Math.floor(brightness * (RAMP.length - 1));
        const ch = RAMP[ci] || ' ';
        if (brightness < 0.08) {
          html += ' ';
        } else {
          html += '<span style="color:rgb(' + r + ',' + g + ',' + b + ')">' + ch + '</span>';
        }
      }
      html += '\n';
    }
    return html;
  }

  /* ── load logo and render ASCII ── */
  const asciiEl = document.getElementById('ldAscii');
  const logoImg = new Image();
  logoImg.crossOrigin = 'anonymous';
  logoImg.onload = function () {
    const cols = Math.min(70, Math.floor(window.innerWidth / 8));
    asciiEl.innerHTML = imageToAscii(logoImg, cols);
  };
  logoImg.onerror = function () {
    /* fallback if logo can't load */
    asciiEl.textContent =
      '  ╭──────────────────────╮\n' +
      '  │ 27                   │\n' +
      '  │                      │\n' +
      '  │        Co            │\n' +
      '  │                      │\n' +
      '  │      Cobalt          │\n' +
      '  │      55.93           │\n' +
      '  ╰──────────────────────╯';
  };
  logoImg.src = 'assets/logo.png';

  /* ── preload logic ── */
  const fill = document.getElementById('ldFill');
  const pct = document.getElementById('ldPct');
  const assetEl = document.getElementById('ldAsset');
  const skipBtn = document.getElementById('ldSkip');

  function dismiss() {
    overlay.classList.add('done');
    setTimeout(() => { overlay.remove(); style.remove(); }, 500);
  }

  skipBtn.addEventListener('click', dismiss);

  function run() {
    const assets = [];

    /* core site assets */
    ['favicon.png', 'apple-touch-icon.png', 'bg.jpg'].forEach(a => assets.push(a));

    /* game thumbnails */
    if (typeof GAMES !== 'undefined') {
      GAMES.forEach(g => { if (g.image) assets.push(g.image); });
    }

    if (!assets.length) { dismiss(); return; }

    let loaded = 0;
    const total = assets.length;

    function tick(name) {
      loaded++;
      const p = Math.round((loaded / total) * 100);
      fill.style.width = p + '%';
      pct.textContent = p + '%';
      assetEl.textContent = 'Loading asset : ' + name;
      if (loaded >= total) {
        assetEl.textContent = 'Loading.... done';
        setTimeout(dismiss, 350);
      }
    }

    assets.forEach(src => {
      const img = new Image();
      const name = src.split('/').pop();
      img.onload = () => tick(name);
      img.onerror = () => tick(name);
      img.src = src;
    });
  }

  /* wait for GAMES array to exist (games.js loads at bottom of body) */
  function waitForGames() {
    if (typeof GAMES !== 'undefined') {
      run();
    } else {
      setTimeout(waitForGames, 30);
    }
  }

  if (document.readyState === 'loading') {
    window.addEventListener('DOMContentLoaded', () => setTimeout(waitForGames, 30));
  } else {
    waitForGames();
  }
})();

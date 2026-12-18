/* ═══ cobalt loader ═══
   Preloads game thumbnails + core assets with ASCII loading screen */

(function () {
  'use strict';

  /* ── ASCII logo ── */
  const ASCII_LOGO = `
  ╭────────────────────────╮
  │ 27                     │
  │                        │
  │        ██████╗         │
  │       ██╔════╝ ╔══╗    │
  │       ██║      ║  ║    │
  │       ██║      ║  ║    │
  │       ╚██████╗ ╚══╝    │
  │        ╚═════╝         │
  │                        │
  │        Cobalt          │
  │        55.93           │
  ╰────────────────────────╯`.trim();

  /* ── build DOM ── */
  const overlay = document.createElement('div');
  overlay.id = 'cobalt-loader';
  overlay.innerHTML = `
    <pre class="ld-logo">${ASCII_LOGO}</pre>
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
    .ld-logo {
      color: #3b82f6;
      font-size: clamp(6px, 1.6vw, 14px);
      line-height: 1.15;
      text-align: center;
      margin-bottom: 36px;
      text-shadow: 0 0 12px rgba(59, 130, 246, 0.4);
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

  /* ── preload logic ── */
  const fill = document.getElementById('ldFill');
  const pct = document.getElementById('ldPct');
  const assetEl = document.getElementById('ldAsset');
  const skipBtn = document.getElementById('ldSkip');

  function dismiss() {
    overlay.classList.add('done');
    setTimeout(() => overlay.remove(), 500);
    style.remove();
  }

  skipBtn.addEventListener('click', dismiss);

  function run() {
    /* gather all assets to preload */
    const assets = [];

    /* core site assets */
    ['assets/logo.png', 'favicon.png', 'apple-touch-icon.png', 'bg.jpg'].forEach(a => assets.push(a));

    /* game thumbnails */
    if (typeof GAMES !== 'undefined') {
      GAMES.forEach(g => {
        if (g.image) assets.push(g.image);
      });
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

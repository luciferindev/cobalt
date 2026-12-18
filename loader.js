/* ═══ cobalt loader ═══
   Preloads game thumbnails + core assets with spinning ASCII logo */

(function () {
  'use strict';

  /* ── build DOM ── */
  const overlay = document.createElement('div');
  overlay.id = 'cobalt-loader';
  overlay.innerHTML = `
    <div class="ld-spin-wrap">
      <img class="ld-logo" src="assets/logo.png" alt="Cobalt">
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
      background: #0b0b0b;
      display: flex; flex-direction: column;
      align-items: center; justify-content: center;
      font-family: ui-monospace, "JetBrains Mono", "Courier New", monospace;
      color: #d6d6d6;
      transition: opacity .4s ease;
    }
    #cobalt-loader.done { opacity: 0; pointer-events: none; }

    .ld-spin-wrap {
      perspective: 600px;
      margin-bottom: 32px;
    }
    .ld-logo {
      width: clamp(80px, 18vw, 140px);
      height: auto;
      animation: ld-rotate 3s ease-in-out infinite;
      transform-style: preserve-3d;
      filter: drop-shadow(0 0 12px rgba(122, 162, 247, 0.3));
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
      height: 18px;
      border: 1px solid #262626;
      background: rgba(122, 162, 247, 0.06);
      border-radius: 2px;
    }
    .ld-bar-fill {
      height: 100%;
      width: 0%;
      background: linear-gradient(90deg, #7aa2f7, #9ece6a);
      border-radius: 1px;
      transition: width .15s linear;
      box-shadow: 0 0 8px rgba(122, 162, 247, 0.35);
    }
    .ld-pct {
      position: absolute;
      top: -22px; right: 0;
      color: #777;
      font-size: 13px;
    }
    .ld-skip {
      margin-top: 20px;
      background: none; border: none;
      color: #555; font-family: inherit;
      font-size: 13px; cursor: pointer;
      letter-spacing: 0.5px;
      transition: color .2s;
    }
    .ld-skip:hover { color: #7aa2f7; }
    .ld-asset {
      margin-top: 14px;
      color: #777;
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

  /* hide loader until the konami gate is cleared */
  overlay.style.display = 'none';

  function waitForGate() {
    if (window.__cobaltGateOpen) {
      overlay.style.display = '';
      waitForGames();
    } else {
      setTimeout(waitForGate, 50);
    }
  }

  if (document.readyState === 'loading') {
    window.addEventListener('DOMContentLoaded', () => setTimeout(waitForGate, 30));
  } else {
    waitForGate();
  }
})();

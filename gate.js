/* ═══ cobalt konami gate ═══
   Blocks site until the Konami Code is entered:
   ↑ ↑ ↓ ↓ ← → ← → B A                        */

(function () {
  'use strict';

  const SEQ = [
    'ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown',
    'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight',
    'b', 'a'
  ];

  const DISPLAY = ['↑', '↑', '↓', '↓', '←', '→', '←', '→', 'B', 'A'];

  /* ── build gate overlay ── */
  const gate = document.createElement('div');
  gate.id = 'konami-gate';
  gate.innerHTML = `
    <div class="kg-content">
      <img class="kg-logo" src="assets/logo.png" alt="cobalt">
      <p class="kg-title">ACCESS RESTRICTED</p>
      <p class="kg-hint">enter the code to continue</p>
      <div class="kg-sequence" id="kgSeq"></div>
      <p class="kg-sub">hint: ↑↑↓↓←→←→BA</p>
    </div>
  `;
  document.body.prepend(gate);

  /* ── styles ── */
  const style = document.createElement('style');
  style.textContent = `
    #konami-gate {
      position: fixed; inset: 0; z-index: 999999;
      background: #0b0b0b;
      display: flex; align-items: center; justify-content: center;
      font-family: 'JetBrains Mono', monospace;
      color: #d6d6d6;
      user-select: none;
    }
    .kg-content {
      text-align: center;
      animation: kgFadeIn .6s ease;
    }
    @keyframes kgFadeIn {
      from { opacity: 0; transform: translateY(20px); }
      to   { opacity: 1; transform: translateY(0); }
    }
    .kg-logo {
      width: 80px; height: 80px;
      margin-bottom: 24px;
      filter: drop-shadow(0 0 20px rgba(122,162,247,.4));
      animation: kgPulse 2s ease-in-out infinite;
    }
    @keyframes kgPulse {
      0%, 100% { filter: drop-shadow(0 0 20px rgba(122,162,247,.3)); }
      50%      { filter: drop-shadow(0 0 30px rgba(122,162,247,.6)); }
    }
    .kg-title {
      font-size: 1.4rem; font-weight: 700;
      color: #7aa2f7;
      letter-spacing: 4px;
      margin: 0 0 8px;
      text-shadow: 0 0 20px rgba(122,162,247,.3);
    }
    .kg-hint {
      color: #777; font-size: .85rem;
      margin: 0 0 28px;
    }
    .kg-sequence {
      display: flex; gap: 6px;
      justify-content: center;
      margin-bottom: 20px;
      min-height: 44px;
    }
    .kg-key {
      width: 36px; height: 36px;
      border: 1px solid #333;
      border-radius: 6px;
      display: flex; align-items: center; justify-content: center;
      font-size: .9rem; font-weight: 700;
      color: #555;
      background: #111;
      transition: all .15s ease;
    }
    .kg-key.hit {
      color: #7aa2f7;
      border-color: #7aa2f7;
      background: rgba(122,162,247,.1);
      box-shadow: 0 0 12px rgba(122,162,247,.3);
      animation: kgPop .2s ease;
    }
    .kg-key.wrong {
      color: #f7768e;
      border-color: #f7768e;
      background: rgba(247,118,142,.1);
      animation: kgShake .3s ease;
    }
    @keyframes kgPop {
      0%   { transform: scale(1); }
      50%  { transform: scale(1.2); }
      100% { transform: scale(1); }
    }
    @keyframes kgShake {
      0%, 100% { transform: translateX(0); }
      25%      { transform: translateX(-4px); }
      75%      { transform: translateX(4px); }
    }
    .kg-sub {
      color: #444; font-size: .7rem;
      margin: 0;
      letter-spacing: 1px;
    }
    #konami-gate.unlocked {
      animation: kgUnlock .6s ease forwards;
    }
    @keyframes kgUnlock {
      0%   { opacity: 1; }
      30%  { opacity: 1; transform: scale(1.02); }
      100% { opacity: 0; transform: scale(.95); pointer-events: none; }
    }
  `;
  document.head.appendChild(style);

  /* ── render key slots ── */
  const seqEl = document.getElementById('kgSeq');
  DISPLAY.forEach(label => {
    const k = document.createElement('div');
    k.className = 'kg-key';
    k.textContent = label;
    seqEl.appendChild(k);
  });

  const keys = seqEl.children;
  let pos = 0;

  /* ── hide everything behind the gate ── */
  document.body.style.overflow = 'hidden';

  /* ── listen for input ── */
  function onKey(e) {
    const expect = SEQ[pos];
    const pressed = e.key.length === 1 ? e.key.toLowerCase() : e.key;

    if (pressed === expect) {
      keys[pos].classList.add('hit');
      pos++;

      if (pos === SEQ.length) {
        document.removeEventListener('keydown', onKey);
        unlock();
      }
    } else {
      /* wrong key — flash red and reset */
      Array.from(keys).forEach(k => {
        k.classList.remove('hit');
        k.classList.add('wrong');
      });
      pos = 0;
      setTimeout(() => {
        Array.from(keys).forEach(k => k.classList.remove('wrong'));
      }, 400);
    }
  }

  document.addEventListener('keydown', onKey);

  function unlock() {
    /* flash all green then dismiss */
    Array.from(keys).forEach(k => {
      k.style.color = '#9ece6a';
      k.style.borderColor = '#9ece6a';
      k.style.boxShadow = '0 0 16px rgba(158,206,106,.4)';
    });

    setTimeout(() => {
      gate.classList.add('unlocked');
      document.body.style.overflow = '';
      setTimeout(() => {
        gate.remove();
        style.remove();
      }, 700);
    }, 500);
  }
})();

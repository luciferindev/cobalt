/* keyboard.js — arrow-key game browsing, / to search, Esc to close */
(function () {
  let kbIdx = -1;
  let hintEl = null;
  let hintTimer = null;

  function getVisibleCards() {
    const sec = document.getElementById('sec-games');
    if (!sec || !sec.classList.contains('active')) return [];
    return Array.from(sec.querySelectorAll('.game-card')).filter(c => c.offsetParent !== null);
  }

  function clearFocus() {
    document.querySelectorAll('.game-card.kb-focus').forEach(c => c.classList.remove('kb-focus'));
  }

  function focusCard(idx) {
    const cards = getVisibleCards();
    if (!cards.length) return;
    clearFocus();
    kbIdx = Math.max(0, Math.min(idx, cards.length - 1));
    const card = cards[kbIdx];
    card.classList.add('kb-focus');
    card.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    showHint();
  }

  function getColumns() {
    const cards = getVisibleCards();
    if (cards.length < 2) return 1;
    const y0 = cards[0].getBoundingClientRect().top;
    for (let i = 1; i < cards.length; i++) {
      if (cards[i].getBoundingClientRect().top !== y0) return i;
    }
    return cards.length;
  }

  function showHint() {
    if (!hintEl) {
      hintEl = document.createElement('div');
      hintEl.className = 'kb-hint';
      hintEl.textContent = '↑↓←→ browse  ·  Enter launch  ·  / search  ·  Esc close';
      document.body.appendChild(hintEl);
    }
    hintEl.classList.add('show');
    clearTimeout(hintTimer);
    hintTimer = setTimeout(() => hintEl.classList.remove('show'), 3000);
  }

  document.addEventListener('keydown', function (e) {
    const tag = (e.target.tagName || '').toLowerCase();
    const inInput = tag === 'input' || tag === 'textarea' || tag === 'select' || e.target.isContentEditable;

    // "/" focuses search bar (unless already typing)
    if (e.key === '/' && !inInput) {
      e.preventDefault();
      const searchEl = document.getElementById('gameSearch') || document.querySelector('.ugs-search');
      if (searchEl) { searchEl.focus(); searchEl.select(); }
      // switch to games tab if not already there
      const gamesTab = document.querySelector('[data-tab="games"]');
      if (gamesTab && !gamesTab.classList.contains('active')) switchTab('games');
      return;
    }

    // Escape: close modal, blur search, or clear kb focus
    if (e.key === 'Escape') {
      const modal = document.querySelector('.modal.open');
      if (modal) { modal.classList.remove('open'); return; }
      if (inInput) { e.target.blur(); return; }
      clearFocus();
      kbIdx = -1;
      return;
    }

    // Arrow keys — only when not in an input
    if (inInput) return;
    const cards = getVisibleCards();
    if (!cards.length) return;

    const cols = getColumns();
    let handled = false;

    switch (e.key) {
      case 'ArrowRight':
        focusCard(kbIdx + 1);
        handled = true;
        break;
      case 'ArrowLeft':
        focusCard(kbIdx - 1);
        handled = true;
        break;
      case 'ArrowDown':
        focusCard(kbIdx + cols);
        handled = true;
        break;
      case 'ArrowUp':
        focusCard(kbIdx >= cols ? kbIdx - cols : 0);
        handled = true;
        break;
      case 'Enter':
        if (kbIdx >= 0 && kbIdx < cards.length) {
          cards[kbIdx].click();
          handled = true;
        }
        break;
    }

    if (handled) e.preventDefault();
  });

  // Clear kb focus on mouse interaction with cards
  document.addEventListener('mouseover', function (e) {
    if (e.target.closest('.game-card')) {
      clearFocus();
      kbIdx = -1;
    }
  });
})();

/*
 * Cobalt Game Search — with autocomplete dropdown
 * Live search filtering + suggestion dropdown for the game library.
 */

(function cobaltSearch() {
  const input = document.getElementById('searchInput');
  if (!input || typeof GAMES === 'undefined') return;

  // --- autocomplete dropdown ---
  const dropdown = document.createElement('div');
  dropdown.className = 'search-dropdown';
  dropdown.id = 'searchDropdown';
  input.closest('.ugs-toolbar').appendChild(dropdown);

  let acIdx = -1;

  function showSuggestions(query) {
    dropdown.innerHTML = '';
    acIdx = -1;
    if (!query) { dropdown.classList.remove('open'); return; }

    const matches = GAMES.filter(g => g.name.toLowerCase().includes(query)).slice(0, 8);
    if (!matches.length) { dropdown.classList.remove('open'); return; }

    matches.forEach((game, i) => {
      const item = document.createElement('div');
      item.className = 'search-item';
      item.dataset.idx = i;

      // highlight matching part
      const name = game.name;
      const lower = name.toLowerCase();
      const start = lower.indexOf(query);
      if (start >= 0) {
        item.innerHTML =
          escHtml(name.slice(0, start)) +
          '<mark>' + escHtml(name.slice(start, start + query.length)) + '</mark>' +
          escHtml(name.slice(start + query.length));
      } else {
        item.textContent = name;
      }

      // tag pills
      if (game.tags && game.tags.length && game.tags[0] !== 'other') {
        const tagSpan = document.createElement('span');
        tagSpan.className = 'search-item-tag';
        tagSpan.textContent = game.tags[0];
        item.appendChild(tagSpan);
      }

      item.addEventListener('mousedown', e => {
        e.preventDefault();
        launchGame(game);
      });
      dropdown.appendChild(item);
    });

    dropdown.classList.add('open');
  }

  function escHtml(s) {
    return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  function launchGame(game) {
    dropdown.classList.remove('open');
    input.value = '';
    filterGrid('');
    if (window.cobaltPlayed) window.cobaltPlayed(game.url);
    if (window.cobaltLaunch) {
      window.cobaltLaunch(game.url, game.name);
    } else {
      window.open(game.url, '_blank');
    }
  }

  // --- grid filtering ---
  function filterGrid(query) {
    const sections = document.querySelectorAll('.letter-section');
    sections.forEach(section => {
      const cards = section.querySelectorAll('.game-card');
      let visibleCount = 0;
      cards.forEach(card => {
        const name = card.dataset.name || '';
        const matchSearch = !query || name.includes(query);
        // also respect active tag filter
        let matchTag = true;
        if (window.cobaltActiveTag && window.cobaltActiveTag()) {
          const url = card.getAttribute('href');
          const game = GAMES.find(g => g.url === url);
          matchTag = game && game.tags && game.tags.includes(window.cobaltActiveTag());
        }
        const show = matchSearch && matchTag;
        card.style.display = show ? '' : 'none';
        if (show) visibleCount++;
      });
      section.style.display = visibleCount > 0 ? '' : 'none';
    });

    const countEl = document.getElementById('game-count');
    if (countEl) {
      const total = document.querySelectorAll('#sections-container .game-card:not([style*="display: none"])').length;
      countEl.textContent = total;
    }
  }

  // --- events ---
  input.addEventListener('input', function () {
    const query = this.value.toLowerCase().trim();
    filterGrid(query);
    showSuggestions(query);
  });

  input.addEventListener('keydown', function (e) {
    const items = dropdown.querySelectorAll('.search-item');
    if (!items.length || !dropdown.classList.contains('open')) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      acIdx = Math.min(acIdx + 1, items.length - 1);
      items.forEach((it, i) => it.classList.toggle('active', i === acIdx));
      items[acIdx].scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      acIdx = Math.max(acIdx - 1, 0);
      items.forEach((it, i) => it.classList.toggle('active', i === acIdx));
      items[acIdx].scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Enter' && acIdx >= 0) {
      e.preventDefault();
      const query = input.value.toLowerCase().trim();
      const matches = GAMES.filter(g => g.name.toLowerCase().includes(query)).slice(0, 8);
      if (matches[acIdx]) launchGame(matches[acIdx]);
    } else if (e.key === 'Escape') {
      dropdown.classList.remove('open');
    }
  });

  input.addEventListener('blur', () => {
    setTimeout(() => dropdown.classList.remove('open'), 150);
  });

  input.addEventListener('focus', function () {
    const query = this.value.toLowerCase().trim();
    if (query) showSuggestions(query);
  });
})();

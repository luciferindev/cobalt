/*
 * Cobalt favorites + recently played.
 * Stars live on every game card; pinned/recent shelves sit above the A-Z list.
 * State is kept in localStorage, keyed by game URL (stable across renames).
 */
(function cobaltShelves() {
  if (typeof GAMES === 'undefined') return;
  const body = document.querySelector('.ugs-body');
  const container = document.getElementById('sections-container');
  if (!body || !container) return;

  const load = (k) => {
    try { const v = JSON.parse(localStorage.getItem(k)); return Array.isArray(v) ? v : []; }
    catch (e) { return []; }
  };
  const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };

  const byUrl = new Map(GAMES.map(g => [g.url, g]));
  let favs = load('cobalt.favs').filter(u => byUrl.has(u));
  let recent = load('cobalt.recent').filter(u => byUrl.has(u));
  const RECENT_MAX = 8;

  // ---- shelves ----
  const shelves = document.createElement('div');
  shelves.id = 'shelves';
  shelves.innerHTML =
    '<div class="shelf" id="shelf-fav" hidden><h3 class="letter-heading">favorites</h3><div class="games-grid"></div></div>' +
    '<div class="shelf" id="shelf-recent" hidden><h3 class="letter-heading">recent <button type="button" class="shelf-clear" id="clearRecent">[clear]</button></h3><div class="games-grid"></div></div>';
  body.insertBefore(shelves, container);

  function makeCard(game) {
    const card = document.createElement('a');
    card.className = 'game-card';
    card.href = game.url;
    card.target = '_blank';
    card.dataset.name = game.name.toLowerCase();

    const img = document.createElement('img');
    img.className = 'game-thumb';
    img.src = game.image;
    img.alt = game.name;
    img.loading = 'lazy';
    img.onerror = function () { this.style.display = 'none'; };

    const info = document.createElement('div');
    info.className = 'game-info';
    const title = document.createElement('span');
    title.className = 'game-title';
    title.textContent = game.name;
    info.appendChild(title);

    card.appendChild(img);
    card.appendChild(info);
    return card;
  }

  function decorate(card) {
    let b = card.querySelector('.fav');
    if (!b) {
      b = document.createElement('button');
      b.type = 'button';
      b.className = 'fav';
      card.appendChild(b);
    }
    const on = favs.includes(card.getAttribute('href'));
    b.classList.toggle('on', on);
    b.textContent = on ? '\u2605' : '\u2606';
    b.setAttribute('aria-label', (on ? 'unfavorite ' : 'favorite ') + (card.dataset.name || 'game'));
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
  }

  function fill(shelfId, urls) {
    const shelf = document.getElementById(shelfId);
    const grid = shelf.querySelector('.games-grid');
    grid.innerHTML = '';
    urls.forEach(u => grid.appendChild(makeCard(byUrl.get(u))));
    shelf.hidden = urls.length === 0;
  }

  function refresh() {
    fill('shelf-fav', favs);
    fill('shelf-recent', recent);
    document.querySelectorAll('.game-card').forEach(decorate);
    syncSearch();
  }

  // shelves are only useful when you're not searching
  const input = document.getElementById('searchInput');
  function syncSearch() {
    shelves.style.display = input && input.value.trim() ? 'none' : '';
  }
  if (input) input.addEventListener('input', syncSearch);

  // ---- events (delegated so shelf cards and grid cards behave the same) ----
  document.addEventListener('click', function (e) {
    const clear = e.target.closest('#clearRecent');
    if (clear) { e.preventDefault(); recent = []; save('cobalt.recent', recent); refresh(); return; }

    const fav = e.target.closest('.fav');
    if (fav) {
      e.preventDefault();
      e.stopPropagation();
      const url = fav.closest('.game-card').getAttribute('href');
      favs = favs.includes(url) ? favs.filter(u => u !== url) : [url].concat(favs);
      save('cobalt.favs', favs);
      refresh();
      return;
    }

    const card = e.target.closest('.game-card');
    if (card) {
      pushRecent(card.getAttribute('href'));
      // re-render after the new tab has opened so the click isn't disturbed
      setTimeout(refresh, 0);
    }
  });

  function pushRecent(url) {
    if (!byUrl.has(url)) return;
    recent = [url].concat(recent.filter(u => u !== url)).slice(0, RECENT_MAX);
    save('cobalt.recent', recent);
  }

  // the random button opens a game without a card click; index.html calls this
  window.cobaltPlayed = function (url) { pushRecent(url); refresh(); };

  refresh();
})();

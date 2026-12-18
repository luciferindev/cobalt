/*
 * Cobalt Game Tags
 * Auto-tags games by keyword matching, plus manual overrides.
 * Provides filter pills above the game grid.
 */

const GAME_TAGS = {
  action:    /shoot|fight|combat|battle|attack|weapon|gun|sword|war|fps|punch|slash|zombie|survival|defend|tower.?def|assault/i,
  puzzle:    /puzzle|match|brain|logic|sudoku|tetris|block|jigsaw|maze|escape.?room|sokoban|word/i,
  racing:    /race|racing|driv|car|kart|speed|drift|truck|rally|moto/i,
  sports:    /sport|soccer|football|basket|tennis|golf|bowl|baseball|hockey|pool|ping.?pong|table.?tennis|boxing|wrestling|ski|snowboard|fish/i,
  platformer:/platform|jump|run|mario|sonic|parkour|climb|tower|dash|ninja/i,
  horror:    /horror|scare|scary|creepy|haunt|fnaf|granny|scp|dark|night|suspens|fear|fright/i,
  strategy:  /strateg|tower|defend|chess|tactic|army|command|conquer|civ|empire|kingdom|manage|tycoon|idle|click|build|craft|farm|sim/i,
  rpg:       /rpg|quest|adventure|dungeon|dragon|knight|wizard|magic|loot|level.?up|undertale|deltarune|pokemon|zelda|role/i,
  multiplayer:/multi|\.io|online|versus|pvp|coop|co-op|party|friend|together|among|gang/i,
  arcade:    /arcade|retro|classic|pac|pong|snake|breakout|space.?invad|asteroid|pixel|8.?bit|flappy|doodle|geometry/i,
  sandbox:   /sandbox|creative|minecraft|craft|build|world|open|block|lego|roblox/i,
  shooter:   /shoot|sniper|gun|bullet|fps|aim|rifle|pistol|bow|arrow|target/i,
};

// manual overrides: { gameUrl: ['tag1', 'tag2'] }
const TAG_OVERRIDES = {
  'https://files.catbox.moe/40745k.html': ['sandbox', 'multiplayer', 'rpg'], // Eaglercraft
};

(function cobaltTags() {
  if (typeof GAMES === 'undefined') return;

  // assign tags to each game
  GAMES.forEach(g => {
    const override = TAG_OVERRIDES[g.url];
    if (override) { g.tags = override; return; }
    const text = (g.name + ' ' + g.desc).toLowerCase();
    g.tags = [];
    for (const [tag, regex] of Object.entries(GAME_TAGS)) {
      if (regex.test(text) && !g.tags.includes(tag)) g.tags.push(tag);
    }
    if (!g.tags.length) g.tags = ['other'];
  });

  // collect all used tags
  const allTags = new Set();
  GAMES.forEach(g => g.tags.forEach(t => allTags.add(t)));
  const tagList = Array.from(allTags).sort();

  // build filter UI
  const toolbar = document.querySelector('.ugs-toolbar');
  if (!toolbar) return;

  const filterWrap = document.createElement('div');
  filterWrap.className = 'tag-filters';
  filterWrap.id = 'tagFilters';

  const allPill = document.createElement('button');
  allPill.type = 'button';
  allPill.className = 'pill active';
  allPill.textContent = 'all';
  allPill.dataset.tag = '';
  filterWrap.appendChild(allPill);

  tagList.forEach(tag => {
    const pill = document.createElement('button');
    pill.type = 'button';
    pill.className = 'pill';
    pill.textContent = tag;
    pill.dataset.tag = tag;
    filterWrap.appendChild(pill);
  });

  toolbar.parentNode.insertBefore(filterWrap, toolbar.nextSibling);

  // filter logic
  let activeTag = '';

  filterWrap.addEventListener('click', e => {
    const pill = e.target.closest('.pill');
    if (!pill) return;
    activeTag = pill.dataset.tag;
    filterWrap.querySelectorAll('.pill').forEach(p => p.classList.toggle('active', p === pill));
    applyTagFilter();
  });

  function applyTagFilter() {
    const cards = document.querySelectorAll('#sections-container .game-card');
    const sections = document.querySelectorAll('.letter-section');

    cards.forEach(card => {
      if (!activeTag) { card.style.display = ''; return; }
      const url = card.getAttribute('href');
      const game = GAMES.find(g => g.url === url);
      card.style.display = (game && game.tags.includes(activeTag)) ? '' : 'none';
    });

    // hide empty letter sections
    sections.forEach(sec => {
      const visible = sec.querySelectorAll('.game-card:not([style*="display: none"])');
      sec.style.display = visible.length ? '' : 'none';
    });

    // update count
    const countEl = document.getElementById('game-count');
    if (countEl) {
      const total = document.querySelectorAll('#sections-container .game-card:not([style*="display: none"])').length;
      countEl.textContent = total;
    }
  }

  // expose for search.js interop
  window.cobaltActiveTag = () => activeTag;
  window.cobaltApplyTagFilter = applyTagFilter;
})();

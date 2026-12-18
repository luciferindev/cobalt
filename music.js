/* ═══════════════════════════════════
   cobalt music player
   YouTube IFrame Player API + Worker search
   ═══════════════════════════════════ */

// ── config ──
const MUSIC_API = 'https://cobalt-music.fzzy593.workers.dev';

// ── state ──
const MusicPlayer = {
  ytPlayer: null,       // YouTube IFrame player instance
  ytReady: false,       // IFrame API loaded & player ready
  queue: [],
  queueIdx: -1,
  liked: JSON.parse(localStorage.getItem('cobalt.music.liked') || '[]'),
  recent: JSON.parse(localStorage.getItem('cobalt.music.recent') || '[]'),
  shuffle: false,
  repeat: 'off', // off | one | all
  volume: parseFloat(localStorage.getItem('cobalt.music.vol') || '80'), // 0-100 for YT API
  playing: false,
  currentTrack: null,
  _progressInterval: null,
  _vizInterval: null,
};

// ── icons (inline SVG) ──
const ICO = {
  play: '<svg viewBox="0 0 24 24" fill="currentColor"><polygon points="6,3 20,12 6,21"/></svg>',
  pause: '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="5" y="3" width="4" height="18"/><rect x="15" y="3" width="4" height="18"/></svg>',
  prev: '<svg viewBox="0 0 24 24" fill="currentColor"><polygon points="19,20 9,12 19,4"/><rect x="5" y="4" width="2" height="16"/></svg>',
  next: '<svg viewBox="0 0 24 24" fill="currentColor"><polygon points="5,4 15,12 5,20"/><rect x="17" y="4" width="2" height="16"/></svg>',
  shuffle: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="16 3 21 3 21 8"/><line x1="4" y1="20" x2="21" y2="3"/><polyline points="21 16 21 21 16 21"/><line x1="15" y1="15" x2="21" y2="21"/><line x1="4" y1="4" x2="9" y2="9"/></svg>',
  repeat: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 014-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 01-4 4H3"/></svg>',
  heart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M20.84 4.61a5.5 5.5 0 00-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 00-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 000-7.78z"/></svg>',
  search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>',
  vol: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19"/><path d="M19.07 4.93a10 10 0 010 14.14M15.54 8.46a5 5 0 010 7.08"/></svg>',
  queue: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/></svg>',
  x: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>',
};

// ── helpers ──
function fmt(s) {
  if (!s || isNaN(s)) return '0:00';
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  return m + ':' + (sec < 10 ? '0' : '') + sec;
}

function saveLiked() { localStorage.setItem('cobalt.music.liked', JSON.stringify(MusicPlayer.liked)); }
function saveRecent() { localStorage.setItem('cobalt.music.recent', JSON.stringify(MusicPlayer.recent.slice(0, 50))); }
function saveVol() { localStorage.setItem('cobalt.music.vol', String(MusicPlayer.volume)); }

function isLiked(id) { return MusicPlayer.liked.some(t => t.id === id); }

function toggleLike(track) {
  const idx = MusicPlayer.liked.findIndex(t => t.id === track.id);
  if (idx >= 0) MusicPlayer.liked.splice(idx, 1);
  else MusicPlayer.liked.unshift({ id: track.id, name: track.name, artist: track.artist, duration: track.duration, thumbnail: track.thumbnail });
  saveLiked();
  renderMusicTab();
  updateBarLike();
}

function addRecent(track) {
  MusicPlayer.recent = MusicPlayer.recent.filter(t => t.id !== track.id);
  MusicPlayer.recent.unshift({ id: track.id, name: track.name, artist: track.artist, duration: track.duration, thumbnail: track.thumbnail });
  if (MusicPlayer.recent.length > 50) MusicPlayer.recent.length = 50;
  saveRecent();
}

// ── YouTube IFrame API loading ──
function loadYouTubeAPI() {
  return new Promise((resolve) => {
    if (window.YT && window.YT.Player) { resolve(); return; }
    // YouTube IFrame API calls this global when ready
    window.onYouTubeIframeAPIReady = () => resolve();
    const tag = document.createElement('script');
    tag.src = 'https://www.youtube.com/iframe_api';
    document.head.appendChild(tag);
  });
}

function createYTPlayer() {
  return new Promise((resolve) => {
    // hidden container for the YT player
    let wrap = document.getElementById('ytPlayerWrap');
    if (!wrap) {
      wrap = document.createElement('div');
      wrap.id = 'ytPlayerWrap';
      wrap.style.cssText = 'position:fixed;top:-9999px;left:-9999px;width:1px;height:1px;overflow:hidden;pointer-events:none;';
      document.body.appendChild(wrap);
      const el = document.createElement('div');
      el.id = 'ytPlayer';
      wrap.appendChild(el);
    }

    MusicPlayer.ytPlayer = new YT.Player('ytPlayer', {
      height: '1',
      width: '1',
      playerVars: {
        autoplay: 0,
        controls: 0,
        disablekb: 1,
        fs: 0,
        modestbranding: 1,
        rel: 0,
        playsinline: 1,
      },
      events: {
        onReady: () => {
          MusicPlayer.ytReady = true;
          MusicPlayer.ytPlayer.setVolume(MusicPlayer.volume);
          resolve();
        },
        onStateChange: onYTStateChange,
        onError: onYTError,
      },
    });
  });
}

function onYTStateChange(event) {
  const state = event.data;
  // YT.PlayerState: ENDED=0, PLAYING=1, PAUSED=2, BUFFERING=3, CUED=5
  if (state === YT.PlayerState.PLAYING) {
    MusicPlayer.playing = true;
    updateBar();
    startProgressPolling();
    startViz();
  } else if (state === YT.PlayerState.PAUSED) {
    MusicPlayer.playing = false;
    updateBar();
    stopProgressPolling();
  } else if (state === YT.PlayerState.ENDED) {
    MusicPlayer.playing = false;
    stopProgressPolling();
    playNext();
  }
}

function onYTError(event) {
  // 2=invalid id, 5=html5 error, 100=not found, 101/150=not embeddable
  console.warn('YT player error:', event.data);
  // try next track
  if (MusicPlayer.queue.length > 1) playNext();
}

// ── progress polling (YT IFrame has no timeupdate event) ──
function startProgressPolling() {
  stopProgressPolling();
  MusicPlayer._progressInterval = setInterval(updateProgress, 500);
}

function stopProgressPolling() {
  if (MusicPlayer._progressInterval) {
    clearInterval(MusicPlayer._progressInterval);
    MusicPlayer._progressInterval = null;
  }
}

// ── API calls ──
async function musicSearch(q) {
  const r = await fetch(MUSIC_API + '/search?q=' + encodeURIComponent(q));
  if (!r.ok) throw new Error('Search failed');
  const data = await r.json();
  return Array.isArray(data) ? data : (data.results || []);
}

// ── playback ──
async function ensurePlayer() {
  if (MusicPlayer.ytReady) return;
  await loadYouTubeAPI();
  await createYTPlayer();
}

async function playTrack(track, addToQueue) {
  await ensurePlayer();

  MusicPlayer.currentTrack = track;
  MusicPlayer.playing = true;

  // load video by ID — audio plays from the YT embed
  MusicPlayer.ytPlayer.loadVideoById(track.id);
  MusicPlayer.ytPlayer.setVolume(MusicPlayer.volume);

  addRecent(track);

  if (addToQueue !== false) {
    if (MusicPlayer.queueIdx < 0 || MusicPlayer.queue[MusicPlayer.queueIdx]?.id !== track.id) {
      MusicPlayer.queue.push(track);
      MusicPlayer.queueIdx = MusicPlayer.queue.length - 1;
    }
  }

  showBar();
  updateBar();
  renderMusicTab();
}

function togglePlay() {
  if (!MusicPlayer.currentTrack || !MusicPlayer.ytReady) return;
  const state = MusicPlayer.ytPlayer.getPlayerState();
  if (state === YT.PlayerState.PLAYING) {
    MusicPlayer.ytPlayer.pauseVideo();
  } else {
    MusicPlayer.ytPlayer.playVideo();
  }
}

function playNext() {
  if (MusicPlayer.queue.length === 0) return;
  if (MusicPlayer.repeat === 'one') {
    MusicPlayer.ytPlayer.seekTo(0);
    MusicPlayer.ytPlayer.playVideo();
    return;
  }
  let next;
  if (MusicPlayer.shuffle) {
    next = Math.floor(Math.random() * MusicPlayer.queue.length);
  } else {
    next = MusicPlayer.queueIdx + 1;
    if (next >= MusicPlayer.queue.length) {
      if (MusicPlayer.repeat === 'all') next = 0;
      else { MusicPlayer.playing = false; updateBar(); return; }
    }
  }
  MusicPlayer.queueIdx = next;
  playTrack(MusicPlayer.queue[next], false);
}

function playPrev() {
  if (MusicPlayer.ytReady && MusicPlayer.ytPlayer.getCurrentTime() > 3) {
    MusicPlayer.ytPlayer.seekTo(0);
    return;
  }
  if (MusicPlayer.queue.length === 0) return;
  let prev = MusicPlayer.queueIdx - 1;
  if (prev < 0) prev = MusicPlayer.repeat === 'all' ? MusicPlayer.queue.length - 1 : 0;
  MusicPlayer.queueIdx = prev;
  playTrack(MusicPlayer.queue[prev], false);
}

// ── bar DOM ──
function createBar() {
  if (document.getElementById('musicBar')) return;
  const bar = document.createElement('div');
  bar.className = 'music-bar';
  bar.id = 'musicBar';
  bar.innerHTML = `
    <div class="mb-track">
      <img class="mb-thumb" id="mbThumb" src="" alt="">
      <div class="mb-info">
        <div class="mb-title" id="mbTitle">&mdash;</div>
        <div class="mb-artist" id="mbArtist">&mdash;</div>
      </div>
    </div>
    <div class="mb-controls">
      <div class="mb-buttons">
        <button class="mb-btn shuffle-btn" id="mbShuffle" title="Shuffle">${ICO.shuffle}</button>
        <button class="mb-btn" id="mbPrev" title="Previous">${ICO.prev}</button>
        <button class="mb-btn play-btn" id="mbPlay" title="Play">${ICO.play}</button>
        <button class="mb-btn" id="mbNext" title="Next">${ICO.next}</button>
        <button class="mb-btn repeat-btn" id="mbRepeat" title="Repeat">${ICO.repeat}</button>
      </div>
      <div class="mb-progress">
        <span class="mb-time" id="mbTimeNow">0:00</span>
        <div class="mb-seek" id="mbSeek"><div class="mb-seek-fill" id="mbSeekFill"></div></div>
        <span class="mb-time" id="mbTimeDur">0:00</span>
      </div>
    </div>
    <div class="mb-right">
      <button class="mb-btn" id="mbLike" title="Like">${ICO.heart}</button>
      <div class="mb-vol-wrap">
        <button class="mb-btn" id="mbVolIcon" title="Volume">${ICO.vol}</button>
        <div class="mb-vol" id="mbVol"><div class="mb-vol-fill" id="mbVolFill"></div></div>
      </div>
      <canvas class="mb-viz" id="mbViz" width="32" height="32"></canvas>
    </div>
  `;
  document.body.appendChild(bar);

  // events
  document.getElementById('mbPlay').addEventListener('click', togglePlay);
  document.getElementById('mbNext').addEventListener('click', playNext);
  document.getElementById('mbPrev').addEventListener('click', playPrev);
  document.getElementById('mbShuffle').addEventListener('click', () => {
    MusicPlayer.shuffle = !MusicPlayer.shuffle;
    document.getElementById('mbShuffle').classList.toggle('active', MusicPlayer.shuffle);
  });
  document.getElementById('mbRepeat').addEventListener('click', () => {
    const modes = ['off', 'all', 'one'];
    const i = (modes.indexOf(MusicPlayer.repeat) + 1) % 3;
    MusicPlayer.repeat = modes[i];
    const btn = document.getElementById('mbRepeat');
    btn.classList.toggle('active', MusicPlayer.repeat !== 'off');
    btn.title = MusicPlayer.repeat === 'one' ? 'Repeat One' : MusicPlayer.repeat === 'all' ? 'Repeat All' : 'Repeat';
  });
  document.getElementById('mbLike').addEventListener('click', () => {
    if (MusicPlayer.currentTrack) toggleLike(MusicPlayer.currentTrack);
  });

  // seek
  const seek = document.getElementById('mbSeek');
  seek.addEventListener('click', (e) => {
    if (!MusicPlayer.ytReady) return;
    const r = seek.getBoundingClientRect();
    const pct = (e.clientX - r.left) / r.width;
    const dur = MusicPlayer.ytPlayer.getDuration();
    if (dur) MusicPlayer.ytPlayer.seekTo(pct * dur, true);
  });

  // volume
  const vol = document.getElementById('mbVol');
  vol.addEventListener('click', (e) => {
    const r = vol.getBoundingClientRect();
    const pct = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
    MusicPlayer.volume = Math.round(pct * 100);
    if (MusicPlayer.ytReady) MusicPlayer.ytPlayer.setVolume(MusicPlayer.volume);
    document.getElementById('mbVolFill').style.width = (pct * 100) + '%';
    saveVol();
  });

  document.getElementById('mbVolFill').style.width = (MusicPlayer.volume) + '%';
}

function showBar() {
  createBar();
  document.getElementById('musicBar').classList.add('active');
  document.body.classList.add('music-active');
}

function updateBar() {
  const t = MusicPlayer.currentTrack;
  if (!t) return;
  document.getElementById('mbTitle').textContent = t.name;
  document.getElementById('mbArtist').textContent = t.artist || 'Unknown';
  const thumb = document.getElementById('mbThumb');
  if (t.thumbnail) thumb.src = t.thumbnail;
  else thumb.src = '';
  document.getElementById('mbPlay').innerHTML = MusicPlayer.playing ? ICO.pause : ICO.play;
  const bar = document.getElementById('musicBar');
  if (bar) bar.classList.toggle('playing', MusicPlayer.playing);
  updateBarLike();
}

function updateBarLike() {
  const btn = document.getElementById('mbLike');
  if (!btn || !MusicPlayer.currentTrack) return;
  btn.classList.toggle('active', isLiked(MusicPlayer.currentTrack.id));
}

function updateProgress() {
  if (!MusicPlayer.ytReady) return;
  try {
    const cur = MusicPlayer.ytPlayer.getCurrentTime() || 0;
    const dur = MusicPlayer.ytPlayer.getDuration() || 0;
    document.getElementById('mbTimeNow').textContent = fmt(cur);
    document.getElementById('mbTimeDur').textContent = fmt(dur);
    if (dur > 0) {
      document.getElementById('mbSeekFill').style.width = ((cur / dur) * 100) + '%';
    }
  } catch (e) { /* player might not be ready */ }
}

// ── visualizer (simulated — YT IFrame doesn't expose raw audio) ──
let vizRAF = null;
function startViz() {
  if (vizRAF) return;
  const canvas = document.getElementById('mbViz');
  if (!canvas) return;
  const c = canvas.getContext('2d');
  const w = 32, h = 32;
  const bars = 8;
  const barValues = new Float32Array(bars);

  function draw() {
    vizRAF = requestAnimationFrame(draw);

    if (!MusicPlayer.playing) {
      // fade out
      for (let i = 0; i < bars; i++) barValues[i] *= 0.85;
    } else {
      // simulate frequency bars with randomized bounce
      for (let i = 0; i < bars; i++) {
        const target = 0.3 + Math.random() * 0.7;
        barValues[i] += (target - barValues[i]) * 0.3;
      }
    }

    c.clearRect(0, 0, w, h);
    const bw = (w / bars) - 1;
    const accent = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim();
    for (let i = 0; i < bars; i++) {
      const bh = barValues[i] * h * 0.85;
      c.fillStyle = accent;
      c.fillRect(i * (bw + 1), h - bh, bw, bh);
    }
  }
  draw();
}

// ── search overlay ──
function createSearchOverlay() {
  if (document.getElementById('musicSearchOverlay')) return;
  const ov = document.createElement('div');
  ov.className = 'music-search-overlay';
  ov.id = 'musicSearchOverlay';
  ov.innerHTML = `
    <div class="music-search-box">
      <div class="music-search-header">
        <span style="color:var(--dim)">${ICO.search}</span>
        <input type="text" id="musicSearchInput" placeholder="search for music..." autocomplete="off" spellcheck="false">
        <button class="music-search-close" id="musicSearchClose">&times;</button>
      </div>
      <div class="music-results" id="musicResults"></div>
    </div>
  `;
  document.body.appendChild(ov);

  ov.addEventListener('click', (e) => { if (e.target === ov) closeSearch(); });
  document.getElementById('musicSearchClose').addEventListener('click', closeSearch);

  let timer;
  document.getElementById('musicSearchInput').addEventListener('input', (e) => {
    clearTimeout(timer);
    const q = e.target.value.trim();
    if (!q) { document.getElementById('musicResults').innerHTML = ''; return; }
    document.getElementById('musicResults').innerHTML = '<div class="music-result-loading">searching...</div>';
    timer = setTimeout(() => doSearch(q), 400);
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && ov.classList.contains('open')) closeSearch();
  });
}

function openSearch() {
  createSearchOverlay();
  const ov = document.getElementById('musicSearchOverlay');
  ov.classList.add('open');
  setTimeout(() => document.getElementById('musicSearchInput').focus(), 100);
}

function closeSearch() {
  const ov = document.getElementById('musicSearchOverlay');
  if (ov) ov.classList.remove('open');
}

async function doSearch(q) {
  const results = document.getElementById('musicResults');
  try {
    const data = await musicSearch(q);
    if (!data.length) {
      results.innerHTML = '<div class="music-result-loading">no results</div>';
      return;
    }
    results.innerHTML = data.map(t => `
      <div class="music-result-item" data-id="${t.id}" data-name="${esc(t.name)}" data-artist="${esc(t.artist)}" data-dur="${t.duration}" data-thumb="${esc(t.thumbnail || '')}">
        <img class="mr-thumb" src="${esc(t.thumbnail || '')}" alt="" loading="lazy">
        <div class="mr-info">
          <div class="mr-name">${esc(t.name)}</div>
          <div class="mr-artist">${esc(t.artist)}</div>
        </div>
        <span class="mr-dur">${fmt(t.duration)}</span>
      </div>
    `).join('');

    results.querySelectorAll('.music-result-item').forEach(el => {
      el.addEventListener('click', () => {
        const track = {
          id: el.dataset.id,
          name: el.dataset.name,
          artist: el.dataset.artist,
          duration: parseInt(el.dataset.dur) || 0,
          thumbnail: el.dataset.thumb,
        };
        MusicPlayer.queue = Array.from(results.querySelectorAll('.music-result-item')).map(r => ({
          id: r.dataset.id, name: r.dataset.name, artist: r.dataset.artist,
          duration: parseInt(r.dataset.dur) || 0, thumbnail: r.dataset.thumb,
        }));
        MusicPlayer.queueIdx = MusicPlayer.queue.findIndex(t => t.id === track.id);
        playTrack(track, false);
        closeSearch();
      });
    });
  } catch (err) {
    results.innerHTML = '<div class="music-result-loading">error: ' + esc(err.message) + '</div>';
  }
}

function esc(s) {
  if (!s) return '';
  const d = document.createElement('div');
  d.textContent = s;
  return d.innerHTML;
}

// ── music tab content ──
function renderMusicTab() {
  const sec = document.getElementById('sec-music');
  if (!sec) return;

  const likedHTML = MusicPlayer.liked.length
    ? MusicPlayer.liked.map((t, i) => trackRow(t, i + 1, 'liked')).join('')
    : '<div class="music-empty">no liked songs yet — search and &hearts; tracks you enjoy</div>';

  const recentHTML = MusicPlayer.recent.length
    ? MusicPlayer.recent.slice(0, 20).map((t, i) => trackRow(t, i + 1, 'recent')).join('')
    : '<div class="music-empty">play something to see your history here</div>';

  const queueHTML = MusicPlayer.queue.length
    ? MusicPlayer.queue.map((t, i) => trackRow(t, i + 1, 'queue', i === MusicPlayer.queueIdx)).join('')
    : '<div class="music-empty">queue is empty</div>';

  sec.querySelector('.music-home').innerHTML = `
    <div class="music-quick-search" id="musicQuickSearch">
      <span style="color:var(--accent)">${ICO.search}</span>
      <span>search for music...</span>
    </div>

    <div>
      <div class="music-section-label">&hearts; liked songs (${MusicPlayer.liked.length})</div>
      <div class="music-liked-list">${likedHTML}</div>
    </div>

    <div>
      <div class="music-section-label">queue (${MusicPlayer.queue.length})</div>
      <div class="music-queue-list">${queueHTML}</div>
    </div>

    <div>
      <div class="music-section-label">recently played</div>
      <div class="music-recent-list">${recentHTML}</div>
    </div>
  `;

  document.getElementById('musicQuickSearch').addEventListener('click', openSearch);

  sec.querySelectorAll('.music-track-row').forEach(row => {
    row.addEventListener('click', (e) => {
      if (e.target.closest('.mtr-action-btn')) return;
      const t = {
        id: row.dataset.id, name: row.dataset.name, artist: row.dataset.artist,
        duration: parseInt(row.dataset.dur) || 0, thumbnail: row.dataset.thumb,
      };
      playTrack(t);
    });
  });

  sec.querySelectorAll('.mtr-like-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const row = btn.closest('.music-track-row');
      const t = {
        id: row.dataset.id, name: row.dataset.name, artist: row.dataset.artist,
        duration: parseInt(row.dataset.dur) || 0, thumbnail: row.dataset.thumb,
      };
      toggleLike(t);
    });
  });
}

function trackRow(t, num, list, isCurrent) {
  const liked = isLiked(t.id);
  const playing = isCurrent || (MusicPlayer.currentTrack && MusicPlayer.currentTrack.id === t.id);
  return `
    <div class="music-track-row${playing ? ' playing' : ''}" data-id="${esc(t.id)}" data-name="${esc(t.name)}" data-artist="${esc(t.artist)}" data-dur="${t.duration || 0}" data-thumb="${esc(t.thumbnail || '')}">
      <span class="mtr-num">${num}</span>
      <img class="mtr-thumb" src="${esc(t.thumbnail || '')}" alt="" loading="lazy">
      <div class="mtr-info">
        <div class="mtr-name">${esc(t.name)}</div>
        <div class="mtr-artist">${esc(t.artist || 'Unknown')}</div>
      </div>
      <span class="mtr-dur">${fmt(t.duration)}</span>
      <div class="mtr-actions">
        <button class="mtr-action-btn mtr-like-btn${liked ? ' liked' : ''}" title="${liked ? 'Unlike' : 'Like'}">${ICO.heart}</button>
      </div>
    </div>
  `;
}

// ── inject music tab into nav ──
const playerScript = document.currentScript.src;
let playerTab;
function openCobaltify() {
  if (playerTab && !playerTab.closed) {
    try {
      if (playerTab.location.href === 'about:blank') {
        playerTab.focus();
        return;
      }
    } catch (_) { /* User navigated away. */ }
  }
  playerTab = window.open('about:blank', '_blank');
  if (!playerTab) {
    alert('Allow pop-ups for Cobalt, then click Music again.');
    return;
  }
  const d = playerTab.document;
  const base = new URL('.', playerScript).href.replaceAll('&','&amp;').replaceAll('"','&quot;');
  const src = playerScript.replaceAll('&','&amp;').replaceAll('"','&quot;');
  d.open();
  d.write(`<!doctype html><html lang="en" data-cobaltify><head>
    <meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
    <base href="${base}"><title>Cobaltify</title>
    <link rel="icon" href="favicon.png">
    <link rel="stylesheet" href="style.css?v=5">
    <link rel="stylesheet" href="music.css?v=1">
    <style>.container.main{padding-top:40px;padding-bottom:130px}</style>
    <script src="settings.js?v=5"></script>
    </head><body><main class="container main"></main>
    <script src="${src}"></script></body></html>`);
  d.close();
}
function initMusic() {
  if (document.documentElement.hasAttribute('data-cobaltify')) {
    initPlayerPage();
    return;
  }
  const nav = document.querySelector('nav[aria-label="Sections"]');
  if (!nav) return;
  const btn = document.createElement('button');
  btn.className = 'nav-tab';
  btn.dataset.tab = 'music';
  btn.textContent = 'music';
  const donateBtn = nav.querySelector('[data-tab="donate"]');
  nav.insertBefore(btn, donateBtn);

  btn.setAttribute('aria-label', 'Music (opens Cobaltify in a new tab)');
  btn.addEventListener('click', openCobaltify);
}

function initPlayerPage() {

  const main = document.querySelector('.container.main');
  const donateSec = document.getElementById('sec-donate');
  const sec = document.createElement('div');
  sec.className = 'section active';
  sec.id = 'sec-music';
  sec.innerHTML = `
    <p class="prompt"><span class="host">cobalt</span> :: <span class="path">~/music</span> &raquo; play</p>
    <div class="section-head">
      <div class="section-label">Cobaltify</div>
    </div>
    <div class="music-home"></div>
  `;
  main.insertBefore(sec, donateSec);

  renderMusicTab();

  // keyboard shortcut: space to toggle play (when not in input)
  document.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
    if (e.code === 'Space' && MusicPlayer.currentTrack) {
      e.preventDefault();
      togglePlay();
    }
  });

  // global shortcut: Ctrl+K opens search
  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
      e.preventDefault();
      openSearch();
    }
  });
}

// ── init ──
document.addEventListener('DOMContentLoaded', initMusic);

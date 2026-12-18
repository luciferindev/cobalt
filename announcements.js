/*
 * Cobalt Announcements
 * Displays pinned announcements at the top of the page.
 * Only authorized users (defined in ANNOUNCE_AUTHORS) can post.
 * Announcements are hardcoded — no backend needed.
 */

const ANNOUNCE_AUTHORS = {
  'loai':   { display: 'Loai',   role: 'dev',   roleColor: '#f7768e' },
  // add more people here:
  // 'name': { display: 'Name', role: 'mod', roleColor: '#9ece6a' },
};

const ANNOUNCEMENTS = [
  {
    id: 1,
    author: 'loai',
    date: '2026-12-17',
    text: 'Welcome to cobalt! A terminal-inspired entertainment hub featuring 400+ games, integrated music streaming, a browser, and more. No ads, no tracking, no accounts required. Cobalt is actively being developed, so expect frequent updates, new additions, and the occasional broken game. Enjoy your stay.'
  },
];

(function cobaltAnnouncements() {
  if (!ANNOUNCEMENTS.length) return;
  const container = document.querySelector('.container.main');
  if (!container) return;

  const wrap = document.createElement('div');
  wrap.className = 'announce-wrap';
  wrap.id = 'announcements';

  ANNOUNCEMENTS.forEach(a => {
    const author = ANNOUNCE_AUTHORS[a.author];
    if (!author) return;

    const el = document.createElement('div');
    el.className = 'announce';

    const header = document.createElement('span');
    header.className = 'announce-author';
    header.innerHTML =
      '<strong>' + author.display + '</strong> ' +
      '<span class="announce-role" style="color:' + author.roleColor + '">[ ' + author.role + ' ]</span>';

    const date = document.createElement('span');
    date.className = 'announce-date';
    date.textContent = a.date;

    const meta = document.createElement('div');
    meta.className = 'announce-meta';
    meta.appendChild(header);
    meta.appendChild(date);

    const body = document.createElement('div');
    body.className = 'announce-body';
    body.textContent = a.text;

    el.appendChild(meta);
    el.appendChild(body);
    wrap.appendChild(el);
  });

  container.insertBefore(wrap, container.firstChild);
})();

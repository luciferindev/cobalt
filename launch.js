/*
 * Cobalt launcher: opens games in an about:blank tab with the game framed inside.
 * about:blank inherits this site's origin, so the game's saves (localStorage) still work.
 * Ctrl/Cmd/Shift/middle-click keep their normal browser behaviour.
 */
(function cobaltLauncher() {
  const useBlank = () => !window.cobaltSettings || window.cobaltSettings.get('blank') !== false;

  window.cobaltLaunch = function (url, name) {
    const abs = new URL(url, location.href).href;
    if (!useBlank()) { window.open(abs, '_blank'); return; }
    const w = window.open('about:blank', '_blank');
    if (!w) { location.href = abs; return; } // popup blocked: fall back to this tab
    const d = w.document;
    d.title = name || document.title;
    d.body.style.cssText = 'margin:0;height:100vh;overflow:hidden;background:#0b0b0b';
    const f = d.createElement('iframe');
    f.src = abs;
    f.style.cssText = 'border:0;width:100%;height:100%;display:block';
    f.allow = 'fullscreen; autoplay; gamepad; clipboard-write; microphone';
    f.setAttribute('allowfullscreen', '');
    d.body.appendChild(f);
  };

  document.addEventListener('click', function (e) {
    if (e.defaultPrevented || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
    if (e.target.closest('.fav')) return;
    if (!useBlank()) return; // plain link: the card's own target=_blank handles it
    const card = e.target.closest('.game-card');
    if (!card) return;
    e.preventDefault();
    const t = card.querySelector('.game-title');
    window.cobaltLaunch(card.getAttribute('href'), t && t.textContent);
  });
})();

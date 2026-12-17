/*
 * Cobalt Game Search
 * Live search filtering for the game library.
 */

(function cobaltSearch() {
  const input = document.getElementById('searchInput');
  if (!input) return;

  input.addEventListener('input', function () {
    const query = this.value.toLowerCase().trim();
    const sections = document.querySelectorAll('.letter-section');

    sections.forEach(section => {
      const cards = section.querySelectorAll('.game-card');
      let visibleCount = 0;

      cards.forEach(card => {
        const name = card.dataset.name || '';
        const match = !query || name.includes(query);
        card.style.display = match ? '' : 'none';
        if (match) visibleCount++;
      });

      section.style.display = visibleCount > 0 ? '' : 'none';
    });
  });
})();

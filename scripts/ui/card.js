// Click on a card header toggles its body. Controls inside the header keep their own clicks.
function initCardToggle(list) {
  list.addEventListener('click', e => {
    const head = e.target.closest('.tile-head');
    if (!head || e.target.closest('a, button, input, select, label, .drag-handle, .relay-toggle')) return;
    const tile = head.parentNode;
    const open = tile.classList.toggle('open');
    tile.dispatchEvent(new CustomEvent('tile-toggle', { bubbles: true, detail: { open: open } }));
    if (open) resizeCardChart(tile);
  });
}

// The canvas has no height while the card is closed, so Chart.js needs a resize once it is shown.
function resizeCardChart(tile) {
  if (typeof Chart === 'undefined' || typeof Chart.getChart !== 'function') return;
  const canvases = tile.querySelectorAll('canvas');
  if (!canvases.length) return;
  requestAnimationFrame(() => {
    canvases.forEach(canvas => {
      const chart = Chart.getChart(canvas);
      if (chart) chart.resize();
    });
  });
}

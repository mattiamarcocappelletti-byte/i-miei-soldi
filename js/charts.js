/* Grafici SVG/HTML leggeri: ciambella per categoria e confronto con il mese precedente. */
(function (root) {
  'use strict';

  // items: [{ id, cents, color }] già ordinati; restituisce l'SVG della ciambella.
  function donut(items, opts = {}) {
    const size = opts.size || 200, stroke = opts.stroke || 26;
    const r = (size - stroke) / 2 - 2, c = 2 * Math.PI * r;
    const total = items.reduce((a, x) => a + x.cents, 0);
    const gap = items.length > 1 ? 2.5 : 0; // 2px di superficie tra i segmenti
    let off = 0;
    const segs = items.map((it) => {
      const len = total ? (it.cents / total) * c : 0;
      const vis = Math.max(0.5, len - gap);
      const s = `<circle class="seg" data-id="${it.id}" cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" style="stroke:${it.color}" stroke-width="${stroke}" stroke-dasharray="${vis.toFixed(2)} ${(c - vis).toFixed(2)}" stroke-dashoffset="${(-off).toFixed(2)}"/>`;
      off += len;
      return s;
    }).join('');
    return `<svg class="donut" viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" role="img" aria-label="${opts.label || 'Spese per categoria'}">
      <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" style="stroke:var(--track)" stroke-width="${stroke}"/>
      <g transform="rotate(-90 ${size / 2} ${size / 2})">${segs}</g></svg>`;
  }

  root.Charts = { donut };
})(self);

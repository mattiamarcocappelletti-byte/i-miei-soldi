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

  // Linea neon con area sfumata sotto. cur/prev: array di centesimi cumulati (uno per giorno).
  // days: giorni del mese; fmt: formatta i centesimi; labels: { cur, prev }.
  function line(cur, prev, opts = {}) {
    const W = 320, H = 150, pl = 8, pr = 8, pt = 16, pb = 22;
    const days = opts.days || Math.max(cur.length, prev.length, 1);
    const max = Math.max(1, ...cur, ...prev);
    const x = (i) => pl + (days <= 1 ? 0 : (i / (days - 1)) * (W - pl - pr));
    const y = (v) => pt + (1 - v / max) * (H - pt - pb);
    const pts = (arr) => arr.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
    const base = (H - pb).toFixed(1);
    const area = cur.length ? `M${x(0).toFixed(1)},${base} L${pts(cur).split(' ').join(' L')} L${x(cur.length - 1).toFixed(1)},${base} Z` : '';
    const lastI = cur.length - 1;
    const dot = lastI >= 0 ? `<circle class="ln-dot" cx="${x(lastI).toFixed(1)}" cy="${y(cur[lastI]).toFixed(1)}" r="4"/>` : '';
    const tick = (d) => `<text x="${x(d - 1).toFixed(1)}" y="${H - 6}" text-anchor="${d === 1 ? 'start' : d === days ? 'end' : 'middle'}">${d}</text>`;
    return `<svg class="line-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${opts.label || 'Spesa del mese giorno per giorno'}">
      <defs><linearGradient id="lnFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--cyan)" stop-opacity=".35"/><stop offset="1" stop-color="var(--cyan)" stop-opacity="0"/></linearGradient></defs>
      <line class="ln-grid" x1="${pl}" x2="${W - pr}" y1="${y(max).toFixed(1)}" y2="${y(max).toFixed(1)}"/>
      <line class="ln-grid" x1="${pl}" x2="${W - pr}" y1="${base}" y2="${base}"/>
      ${prev.length ? `<polyline class="ln-prev" points="${pts(prev)}"/>` : ''}
      ${area ? `<path class="ln-area" d="${area}" fill="url(#lnFill)"/>` : ''}
      ${cur.length ? `<polyline class="ln-cur" points="${pts(cur)}"/>` : ''}
      ${dot}
      ${tick(1)}${days >= 20 ? tick(15) : ''}${tick(days)}
    </svg>`;
  }

  root.Charts = { donut, line };
})(self);

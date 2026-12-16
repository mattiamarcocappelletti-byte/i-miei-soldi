/* Dati di esempio: tutti marcati demo:true, si tolgono con un tocco. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./money.js'));
  else root.Demo = factory(root.Money);
})(typeof self !== 'undefined' ? self : this, function (M) {
  'use strict';

  // Generatore pseudo-casuale fisso: gli esempi sono sempre uguali.
  function rng(seed) {
    let s = seed >>> 0;
    return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  }

  const SPESE = [
    ['spesa', ['Supermercato', 'Spesa settimanale', 'Frutta e verdura', 'Panetteria'], 1800, 7500, 6],
    ['ristoranti', ['Caffè', 'Pizza con amici', 'Pranzo fuori', 'Aperitivo', 'Gelato'], 150, 3800, 9],
    ['trasporti', ['Benzina', 'Biglietto treno', 'Parcheggio', 'Metro'], 200, 6000, 4],
    ['svago', ['Cinema', 'Libro', 'Scarpe', 'Regalo', 'Concerto'], 900, 6500, 3],
    ['salute', ['Farmacia'], 600, 2400, 1],
  ];

  // cats: categorie già presenti (con .key). Restituisce gli oggetti da salvare.
  function build(todayIso, cats, newId) {
    const r = rng(20261216);
    const byKey = (k) => (cats.find((c) => c.key === k) || {}).id;
    const nowYm = M.monthOf(todayIso);
    const start = M.monthAdd(nowYm, -2);
    const tx = [];
    for (let k = 0; k < 3; k++) {
      const ym = M.monthAdd(start, k);
      const y = Number(ym.slice(0, 4)), m = Number(ym.slice(5, 7));
      const last = ym === nowYm ? Number(todayIso.slice(8, 10)) : M.daysInMonth(y, m);
      for (const [key, notes, min, max, n] of SPESE) {
        const count = ym === nowYm ? Math.max(1, Math.round((n * last) / M.daysInMonth(y, m))) : n + Math.floor(r() * 3) - 1;
        for (let i = 0; i < count; i++) {
          const day = 1 + Math.floor(r() * last);
          const cents = Math.round((min + r() * (max - min)) / 10) * 10;
          tx.push({ id: newId(), date: M.iso(y, m, day), cents, kind: 'out', catId: byKey(key), note: notes[Math.floor(r() * notes.length)], src: 'manual', demo: true, createdAt: Date.now() });
        }
      }
    }
    const recs = [
      { name: 'Stipendio', cents: 185000, kind: 'in', key: 'stipendio', day: 10 },
      { name: 'Affitto', cents: 65000, kind: 'out', key: 'casa', day: 5 },
      { name: 'Luce e gas', cents: 8900, kind: 'out', key: 'bollette', day: 18, every: 2 },
      { name: 'Internet casa', cents: 2690, kind: 'out', key: 'bollette', day: 22 },
      { name: 'Netflix', cents: 1399, kind: 'out', key: 'abbonamenti', day: 15 },
      { name: 'Palestra', cents: 3900, kind: 'out', key: 'abbonamenti', day: 1 },
    ].map((x) => ({ id: newId(), name: x.name, cents: x.cents, kind: x.kind, catId: byKey(x.key), every: x.every || 1, day: x.day, start, auto: true, skipped: [], demo: true }));

    const y0 = Number(todayIso.slice(0, 4));
    const goals = [
      { id: newId(), name: 'Vacanza estiva', emoji: '🏖️', target: 150000, deadline: (y0 + 1) + '-07-31', deposits: [
        { id: newId(), date: M.monthAdd(nowYm, -2) + '-12', cents: 15000 },
        { id: newId(), date: M.monthAdd(nowYm, -1) + '-12', cents: 15000 },
      ], demo: true },
      { id: newId(), name: 'Fondo emergenze', emoji: '🛟', target: 300000, deadline: (y0 + 1) + '-12-31', deposits: [
        { id: newId(), date: M.monthAdd(nowYm, -2) + '-02', cents: 50000 },
      ], demo: true },
    ];
    const budgets = { spesa: 35000, ristoranti: 12000, trasporti: 10000, svago: 15000, abbonamenti: 6000 };
    return { tx, recs, goals, budgets };
  }

  return { build };
});

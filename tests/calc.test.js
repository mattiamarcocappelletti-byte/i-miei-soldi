/* Test dei calcoli del mese. Esegui: node --test tests/*.test.js */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../js/calc.js');

const cats = [
  { id: 'casa', key: 'casa', kind: 'out', budget: 0 },
  { id: 'spesa', key: 'spesa', kind: 'out', budget: 40000 },
  { id: 'bar', key: 'ristoranti', kind: 'out', budget: 10000 },
  { id: 'stip', key: 'stipendio', kind: 'in', budget: 0 },
];
const tx = (date, cents, catId, kind = 'out', extra = {}) => ({ id: date + cents + catId, date, cents, catId, kind, ...extra });
const base = () => ({ cats, tx: [], recs: [], goals: [] });
const TODAY = '2026-12-16';

test('saldo, entrate e uscite del mese, ignorando gli altri mesi', () => {
  const s = base();
  s.tx.push(tx('2026-12-01', 185000, 'stip', 'in'), tx('2026-12-02', 4530, 'spesa'), tx('2026-12-05', 120, 'bar'),
    tx('2026-11-30', 99999, 'spesa'), tx('2027-01-01', 50000, 'spesa'));
  const r = C.summary(s, '2026-12', TODAY);
  assert.equal(r.income, 185000);
  assert.equal(r.expense, 4650);
  assert.equal(r.balance, 180350);
  assert.equal(r.mode, 'income');
  assert.equal(r.available, 180350);
  assert.equal(r.daysLeft, 16);
  assert.equal(r.perDay, Math.floor(180350 / 16));
});

test('«puoi ancora spendere» toglie ricorrenti in arrivo e quote degli obiettivi', () => {
  const s = base();
  s.tx.push(tx('2026-12-01', 185000, 'stip', 'in'), tx('2026-12-02', 4530, 'spesa'));
  s.recs.push({ id: 'aff', name: 'Affitto', cents: 65000, kind: 'out', catId: 'casa', every: 1, day: 20, start: '2026-01' });
  s.recs.push({ id: 'luce', name: 'Luce', cents: 9000, kind: 'out', catId: 'casa', every: 2, day: 5, start: '2026-11' }); // non tocca a dicembre
  s.goals.push({ id: 'g', name: 'Vacanze', target: 120000, deadline: '2027-05-31', deposits: [] });
  const r = C.summary(s, '2026-12', TODAY);
  assert.equal(r.upcomingOut, 65000);
  assert.equal(r.goalsLeft, 20000); // 1.200 € in 6 mesi (dic-mag)
  assert.equal(r.available, 185000 - 4530 - 65000 - 20000);
});

test('una ricorrente registrata non si conta due volte', () => {
  const s = base();
  s.tx.push(tx('2026-12-01', 185000, 'stip', 'in'), tx('2026-12-20', 65000, 'casa', 'out', { recKey: 'aff@2026-12' }));
  s.recs.push({ id: 'aff', name: 'Affitto', cents: 65000, kind: 'out', catId: 'casa', every: 1, day: 20, start: '2026-01' });
  const r = C.summary(s, '2026-12', TODAY);
  assert.equal(r.upcomingOut, 0);
  assert.equal(r.available, 185000 - 65000);
});

test('stipendio ricorrente non ancora arrivato conta come entrata prevista', () => {
  const s = base();
  s.recs.push({ id: 'st', name: 'Stipendio', cents: 185000, kind: 'in', catId: 'stip', every: 1, day: 27, start: '2026-06' });
  s.tx.push(tx('2026-12-03', 2000, 'bar'));
  const r = C.summary(s, '2026-12', TODAY);
  assert.equal(r.mode, 'income');
  assert.equal(r.available, 185000 - 2000);
});

test('senza entrate si usa il totale dei budget; senza nulla non si inventa un numero', () => {
  const s = base();
  s.tx.push(tx('2026-12-03', 2000, 'bar'));
  let r = C.summary(s, '2026-12', TODAY);
  assert.equal(r.mode, 'budget');
  assert.equal(r.available, 50000 - 2000);
  const vuoto = { ...base(), cats: cats.map((c) => ({ ...c, budget: 0 })) };
  r = C.summary(vuoto, '2026-12', TODAY);
  assert.equal(r.mode, 'none');
  assert.equal(r.available, null);
});

test('ricorrenti: giorno 31 nei mesi corti, ogni 2 mesi, fine, saltate', () => {
  const r = { id: 'x', cents: 100, kind: 'out', every: 1, day: 31, start: '2026-01' };
  assert.equal(C.recDate(r, '2026-02'), '2026-02-28');
  assert.equal(C.recDate(r, '2028-02'), '2028-02-29');
  assert.equal(C.recDate(r, '2025-12'), null);
  const bi = { ...r, every: 2, day: 5, start: '2026-11' };
  assert.equal(C.recDate(bi, '2026-12'), null);
  assert.equal(C.recDate(bi, '2027-01'), '2027-01-05');
  assert.equal(C.recDate({ ...r, end: '2026-06' }, '2026-07'), null);
  const s = base();
  s.recs.push({ id: 'n', name: 'Netflix', cents: 1399, kind: 'out', catId: 'casa', every: 1, day: 15, start: '2026-10', skipped: ['2026-11'] });
  const due = C.dueRecurring(s, TODAY);
  assert.deepEqual(due.map((d) => d.key), ['n@2026-10', 'n@2026-12']);
  s.tx.push(tx('2026-10-15', 1399, 'casa', 'out', { recKey: 'n@2026-10' }));
  assert.deepEqual(C.dueRecurring(s, TODAY).map((d) => d.key), ['n@2026-12']);
});

test('ricorrenti scadute da più di 12 mesi non vengono recuperate', () => {
  const s = base();
  s.recs.push({ id: 'a', name: 'A', cents: 100, kind: 'out', catId: 'casa', every: 1, day: 1, start: '2024-01' });
  assert.equal(C.dueRecurring(s, TODAY).length, 13); // da dic 2025 a dic 2026
});

test('obiettivi: quota mensile arrotondata per eccesso e stabile durante il mese', () => {
  const g = { id: 'g', target: 100000, deadline: '2027-02-28', deposits: [{ date: '2026-10-01', cents: 10000 }] };
  let st = C.goalStatus(g, TODAY);
  assert.equal(st.monthsLeft, 3);
  assert.equal(st.quota, 30000); // 900 € / 3
  assert.equal(st.leftThisMonth, 30000);
  g.deposits.push({ date: '2026-12-10', cents: 12000 });
  st = C.goalStatus(g, TODAY);
  assert.equal(st.quota, 30000);
  assert.equal(st.leftThisMonth, 18000);
  assert.equal(st.saved, 22000);
  assert.equal(st.pct, 22);
  const dispari = { id: 'd', target: 100000, deadline: '2027-02-01', deposits: [] };
  assert.equal(C.goalStatus(dispari, TODAY).quota, 33334);
});

test('obiettivi scaduti o raggiunti', () => {
  const scaduto = { id: 's', target: 50000, deadline: '2026-11-30', deposits: [{ date: '2026-05-01', cents: 20000 }] };
  let st = C.goalStatus(scaduto, TODAY);
  assert.equal(st.expired, true);
  assert.equal(st.quota, 30000);
  const fatto = { id: 'f', target: 50000, deadline: '2027-11-30', deposits: [{ date: '2026-05-01', cents: 60000 }] };
  st = C.goalStatus(fatto, TODAY);
  assert.equal(st.done, true);
  assert.equal(st.quota, 0);
  assert.equal(st.pct, 100);
});

test('budget: avvisi all’80% e al 100%', () => {
  assert.equal(C.budgetLevel(7999, 10000), 'ok');
  assert.equal(C.budgetLevel(8000, 10000), 'warn');
  assert.equal(C.budgetLevel(9999, 10000), 'warn');
  assert.equal(C.budgetLevel(10000, 10000), 'over');
  assert.equal(C.budgetLevel(500, 0), 'none');
  assert.equal(C.crossed(7000, 8000, 10000), 80);
  assert.equal(C.crossed(7000, 12000, 10000), 100);
  assert.equal(C.crossed(8500, 9000, 10000), null);
  assert.equal(C.crossed(10500, 11000, 10000), null);
  const s = base();
  s.tx.push(tx('2026-12-02', 8500, 'bar'), tx('2026-12-03', 41000, 'spesa'));
  const b = C.budgets(s, '2026-12');
  assert.deepEqual(b.map((x) => [x.cat.id, x.level, x.pct, x.left]), [['spesa', 'over', 102, -1000], ['bar', 'warn', 85, 1500]]);
});

test('confronto con il mese precedente', () => {
  const s = base();
  s.tx.push(tx('2026-11-03', 30000, 'spesa'), tx('2026-11-04', 5000, 'bar'), tx('2026-12-03', 36000, 'spesa'), tx('2026-12-04', 1000, 'casa'));
  const c = C.compare(s, '2026-12');
  assert.equal(c.prevYm, '2026-11');
  assert.equal(c.totCur, 37000);
  assert.equal(c.totPrev, 35000);
  assert.equal(c.diff, 2000);
  assert.equal(c.pct, 5);
  const spesa = c.rows.find((r) => r.catId === 'spesa');
  assert.equal(spesa.pct, 20);
  assert.equal(c.rows.find((r) => r.catId === 'casa').pct, null);
});

test('confronto sullo stesso periodo del mese precedente', () => {
  const s = base();
  s.tx.push(tx('2026-11-10', 30000, 'spesa'), tx('2026-11-25', 20000, 'spesa'), tx('2026-12-12', 25000, 'spesa'));
  const c = C.compare(s, '2026-12', 16);
  assert.equal(c.totPrev, 30000);
  assert.equal(c.totCur, 25000);
  assert.equal(c.pct, -16);
  assert.equal(C.compare(s, '2026-12').totPrev, 50000);
});

test('obiettivo creato con soldi già da parte: non pesa sul mese corrente', () => {
  const g = { id: 'n', target: 120000, deadline: '2027-05-31', deposits: [{ date: TODAY, cents: 30000, initial: true }] };
  const st = C.goalStatus(g, TODAY);
  assert.equal(st.saved, 30000);
  assert.equal(st.quota, 15000); // 900 € in 6 mesi
  assert.equal(st.leftThisMonth, 15000);
  const s = base();
  s.tx.push(tx('2026-12-01', 100000, 'stip', 'in'));
  s.goals.push(g);
  const r = C.summary(s, '2026-12', TODAY);
  assert.equal(r.goalsDeposited, 0);
  assert.equal(r.available, 100000 - 15000);
});

test('versamento del mese: riduce la quota restante ma il totale tolto resta la quota', () => {
  const s = base();
  s.tx.push(tx('2026-12-01', 100000, 'stip', 'in'));
  s.goals.push({ id: 'v', target: 60000, deadline: '2027-05-31', deposits: [{ date: '2026-12-05', cents: 4000 }] });
  const r = C.summary(s, '2026-12', TODAY);
  assert.equal(r.goalsDeposited, 4000);
  assert.equal(r.goalsLeft, 6000);
  assert.equal(r.available, 100000 - 10000);
});

test('spesa cumulata giorno per giorno, in centesimi interi', () => {
  const txs = [tx('2026-02-01', 1010, 'spesa'), tx('2026-02-01', 5, 'bar'), tx('2026-02-03', 2990, 'spesa'),
    tx('2026-02-03', 50000, 'stip', 'in'), tx('2026-01-31', 777, 'spesa'), tx('2026-02-28', 1, 'bar')];
  const full = C.dailyCumulative(txs, '2026-02', 'out');
  assert.equal(full.length, 28);
  assert.deepEqual(full.slice(0, 4), [1015, 1015, 4005, 4005]);
  assert.equal(full[27], 4006);
  assert.ok(full.every(Number.isInteger));
  assert.deepEqual(C.dailyCumulative(txs, '2026-02', 'out', 3), [1015, 1015, 4005]);
  assert.deepEqual(C.dailyCumulative(txs, '2026-02', 'in', 3), [0, 0, 50000]);
  assert.equal(C.dailyCumulative(txs, '2024-02', 'out').length, 29);
});

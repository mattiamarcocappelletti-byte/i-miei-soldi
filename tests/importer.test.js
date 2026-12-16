/* Test dell'importazione. Esegui: node --test tests/*.test.js */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const zlib = require('node:zlib');
const I = require('../js/importer.js');
const X = require('../js/xlsx-lite.js');

const fx = (f) => fs.readFileSync(path.join(__dirname, 'fixtures', f));
const cats = [
  { id: 'c-spesa', key: 'spesa', kind: 'out' }, { id: 'c-bol', key: 'bollette', kind: 'out' },
  { id: 'c-abb', key: 'abbonamenti', kind: 'out' }, { id: 'c-bar', key: 'ristoranti', kind: 'out' },
  { id: 'c-altro', key: 'altro', kind: 'out' }, { id: 'c-stip', key: 'stipendio', kind: 'in' }, { id: 'c-ent', key: 'entrate', kind: 'in' },
];

test('CSV con righe di titolo, punto e virgola, virgolette e riga di saldo', () => {
  const rows = I.parseCSV(I.decode(fx('banca-esempio.csv')));
  const map = I.detectColumns(rows);
  assert.equal(map.header, 2);
  assert.equal(map.date, 0); // data operazione, non valuta
  assert.equal(map.amount, 3);
  assert.equal(map.desc, 2);
  const { rows: out, skipped } = I.buildRows(rows, map);
  assert.equal(out.length, 6);
  assert.equal(skipped.length, 1);
  assert.deepEqual(out[1], { line: 5, date: '2026-11-03', cents: 185000, desc: 'BONIFICO A VOSTRO FAVORE; STIPENDIO NOVEMBRE' });
  assert.equal(out.reduce((a, r) => a + r.cents, 0), 172616); // = saldo finale del file
});

test('CSV in Windows-1252 con virgola come separatore e importi inglesi', () => {
  const text = 'Date,Description,Amount\n2026-12-01,"Caffè, cornetto",-3.50\n2026-12-02,Rimborso,"1,200.00"\n';
  const bytes = Buffer.from(text, 'latin1');
  const rows = I.parseCSV(I.decode(bytes));
  const map = I.detectColumns(rows);
  const { rows: out } = I.buildRows(rows, map);
  assert.deepEqual(out.map((r) => [r.date, r.cents, r.desc]), [['2026-12-01', -350, 'Caffè, cornetto'], ['2026-12-02', 120000, 'Rimborso']]);
});

test('Excel .xlsx con colonne Dare/Avere e date vere', async () => {
  const rows = await X.read(fx('banca-dare-avere.xlsx'), async (b) => zlib.inflateRawSync(b));
  assert.deepEqual(rows[0], ['Lista movimenti']);
  const map = I.detectColumns(rows);
  assert.equal(map.debit, 2);
  assert.equal(map.credit, 3);
  assert.equal(map.date, 0);
  const { rows: out } = I.buildRows(rows, map);
  assert.deepEqual(out.map((r) => [r.date, r.cents]), [['2026-11-02', -4530], ['2026-11-03', 185000], ['2026-11-10', -6215], ['2026-11-20', -30]]);
  assert.equal(out[3].desc, 'Caffè & Cornetto <Duomo>');
});

test('tabella HTML travestita da .xls', () => {
  const html = '<html><table><tr><th>Data</th><th>Descrizione</th><th>Importo</th></tr><tr><td>01/12/2026</td><td>Farmacia&nbsp;Centrale</td><td>-12,40</td></tr></table></html>';
  const bytes = Buffer.from(html);
  assert.equal(I.sniff(bytes), 'html');
  const rows = I.parseHTMLTable(html);
  const { rows: out } = I.buildRows(rows, I.detectColumns(rows));
  assert.deepEqual(out, [{ line: 2, date: '2026-12-01', cents: -1240, desc: 'Farmacia Centrale' }]);
  assert.equal(I.sniff(Buffer.from([0xd0, 0xcf, 0x11, 0xe0])), 'xls-old');
  assert.equal(I.sniff(fx('banca-dare-avere.xlsx')), 'xlsx');
});

test('doppioni: stessi dati già salvati, ma due caffè uguali nello stesso file restano', () => {
  const existing = [
    { date: '2026-11-05', cents: 120, kind: 'out', desc: 'PAGAMENTO POS BAR CENTRALE', src: 'import' },
    { date: '2026-11-10', cents: 6215, kind: 'out', note: 'luce', src: 'manual' },
  ];
  const rows = [
    { date: '2026-11-05', cents: -120, desc: 'Pagamento POS  bar centrale' },
    { date: '2026-11-05', cents: -120, desc: 'PAGAMENTO POS BAR CENTRALE' },
    { date: '2026-11-10', cents: -6215, desc: 'ADDEBITO DIRETTO ENEL ENERGIA' },
    { date: '2026-11-11', cents: -6215, desc: 'ADDEBITO DIRETTO ENEL ENERGIA' },
  ];
  const marked = I.markDuplicates(rows, existing);
  assert.deepEqual(marked.map((r) => r.dup), ['exact', null, 'similar', null]);
});

test('reimportare lo stesso file trova solo doppioni', () => {
  const rows = I.buildRows(I.parseCSV(I.decode(fx('banca-esempio.csv'))), I.detectColumns(I.parseCSV(I.decode(fx('banca-esempio.csv'))))).rows;
  const saved = rows.map((r) => ({ date: r.date, cents: Math.abs(r.cents), kind: r.cents < 0 ? 'out' : 'in', desc: r.desc, src: 'import' }));
  assert.ok(I.markDuplicates(rows, saved).every((r) => r.dup === 'exact'));
});

test('categorie suggerite e apprese', () => {
  assert.equal(I.guessCategory('PAGAMENTO POS ESSELUNGA MILANO', 'out', cats), 'c-spesa');
  assert.equal(I.guessCategory('ADDEBITO DIRETTO ENEL ENERGIA', 'out', cats), 'c-bol');
  assert.equal(I.guessCategory('NETFLIX.COM', 'out', cats), 'c-abb');
  assert.equal(I.guessCategory('BONIFICO A VOSTRO FAVORE STIPENDIO', 'in', cats), 'c-stip');
  assert.equal(I.guessCategory('XYZ SRL', 'out', cats), 'c-altro');
  const hist = new Map([['out|' + I.normDesc('XYZ SRL'), 'c-bar']]);
  assert.equal(I.guessCategory('xyz  srl', 'out', cats, hist), 'c-bar');
});

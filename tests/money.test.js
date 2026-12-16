/* Test di importi e date. Esegui: node --test tests/ */
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const M = require('../js/money.js');

test('importi italiani e inglesi diventano centesimi interi', () => {
  const casi = [
    ['1.234,56', 123456], ['1234,56', 123456], ['-12,5', -1250], ['12', 1200], ['0,07', 7],
    ['€ 1.234,56', 123456], ['1.234,56 €', 123456], ['-1.234,56 EUR', -123456], ['(45,30)', -4530],
    ['45,30-', -4530], ['+3,00', 300], ['1,234.56', 123456], ['1.234', 123400], ['1.234.567', 123456700],
    ['12.5', 1250], ['1 234,56', 123456], ['1 234,56', 123456], ["1'234.56", 123456], ['−8,10', -810],
    ['0,005', 1], ['0,004', 0], ['2,675', 268],
  ];
  for (const [s, c] of casi) assert.equal(M.parseCents(s), c, s);
});

test('separatore decimale imposto dalla colonna', () => {
  assert.equal(M.parseCents('1.234', ','), 123400);
  assert.equal(M.parseCents('1.234', '.'), 123);
  assert.equal(M.parseCents('1,5', '.'), null);
  assert.equal(M.parseCents('1,500', '.'), 150000);
  assert.equal(M.parseCents('1,234'), 123);
  assert.equal(M.detectDecimal(['1.234,56', '12,00', '-3,1']), ',');
  assert.equal(M.detectDecimal(['1,234.56', '12.00']), '.');
});

test('numeri delle celle Excel senza errori binari', () => {
  assert.equal(M.parseCents(0.1 + 0.2), 30);
  assert.equal(M.parseCents(1.005), 101);
  assert.equal(M.parseCents(-62.15), -6215);
  assert.equal(M.parseCents(1850), 185000);
  assert.equal(M.parseCents(19.99 * 3), 5997);
});

test('testi che non sono importi', () => {
  for (const s of ['', 'abc', '12,34,56', '1.2.3,4,5', null, undefined, '€', '--5']) assert.equal(M.parseCents(s), null, String(s));
});

test('somma di 0,10 dieci volte fa esattamente 1,00 €', () => {
  let tot = 0;
  for (let i = 0; i < 10; i++) tot += M.parseCents('0,10');
  assert.equal(tot, 100);
  assert.equal(M.fmt(tot), '1,00 €');
});

test('formato in euro', () => {
  assert.equal(M.fmt(123456), '1.234,56 €');
  assert.equal(M.fmt(-5), '−0,05 €');
  assert.equal(M.fmt(100000000), '1.000.000,00 €');
  assert.equal(M.fmt(250, { sign: true }), '+2,50 €');
  assert.equal(M.fmt(1200, { noCents: true }), '12 €');
  assert.equal(M.plain(-123456), '-1234,56');
  assert.equal(M.plain(7), '0,07');
});

test('date: formato italiano, ISO, anno a due cifre, seriale Excel', () => {
  assert.equal(M.parseDate('02/11/2026'), '2026-11-02');
  assert.equal(M.parseDate('2.11.26'), '2026-11-02');
  assert.equal(M.parseDate('2026-11-02'), '2026-11-02');
  assert.equal(M.parseDate('2026-11-02T10:00:00'), '2026-11-02');
  assert.equal(M.parseDate(46328), '2026-11-02');
  assert.equal(M.parseDate('31/02/2026'), null);
  assert.equal(M.parseDate('Saldo'), null);
  assert.equal(M.parseDate('29/02/2028'), '2028-02-29');
});

test('mesi e divisioni', () => {
  assert.equal(M.monthAdd('2026-12', 1), '2027-01');
  assert.equal(M.monthAdd('2026-01', -1), '2025-12');
  assert.equal(M.monthAdd('2026-03', -15), '2024-12');
  assert.equal(M.monthDiff('2026-12', '2027-06'), 6);
  assert.equal(M.ceilDiv(100000, 3), 33334);
  assert.equal(M.ceilDiv(99999, 3), 33333);
  assert.equal(M.pct(800, 1000), 80);
  assert.equal(M.pct(799, 1000), 79);
  assert.equal(M.monthLabel('2026-12'), 'Dicembre 2026');
});

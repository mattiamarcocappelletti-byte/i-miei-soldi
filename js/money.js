/* Importi in centesimi interi e date in formato 'AAAA-MM-GG'.
   Nessun calcolo passa dai numeri decimali: i testi si leggono cifra per cifra. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Money = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  /* ---------- Importi ---------- */

  // Indovina il separatore decimale guardando una colonna di testi ("1.234,56" → ',').
  function detectDecimal(values) {
    let comma = 0, dot = 0;
    for (const raw of values) {
      if (raw == null || typeof raw === 'number') continue;
      const s = String(raw).replace(/[^\d.,]/g, '');
      const m = s.match(/([.,])(\d{1,2})$/);
      if (m) { if (m[1] === ',') comma++; else dot++; continue; }
      if (s.includes(',') && s.includes('.')) {
        if (s.lastIndexOf(',') > s.lastIndexOf('.')) comma++; else dot++;
      }
    }
    if (dot > comma) return '.';
    return ',';
  }

  // Testo o numero → centesimi interi (con segno). null se non è un importo.
  // dec: separatore decimale noto (',' o '.'); se manca lo si deduce dal testo.
  function parseCents(input, dec) {
    if (input == null) return null;
    if (typeof input === 'number') {
      if (!isFinite(input)) return null;
      // Le celle numeriche di Excel: 15 cifre significative bastano e tolgono il rumore binario.
      return parseCents(String(Number(input.toPrecision(15))), '.');
    }
    let s = String(input).trim().replace(/[  \s]/g, '').replace(/€|eur(o)?/gi, '');
    if (!s) return null;
    let neg = false;
    if (/^\(.*\)$/.test(s)) { neg = true; s = s.slice(1, -1); }
    if (/^[-−–]/.test(s)) { neg = true; s = s.slice(1); }
    else if (/^\+/.test(s)) s = s.slice(1);
    if (/[-−–]$/.test(s)) { neg = !neg; s = s.slice(0, -1); }
    s = s.replace(/'/g, '');
    if (!/^[\d.,]+$/.test(s) || !/\d/.test(s)) return null;

    let d = dec;
    if (d !== ',' && d !== '.') {
      const hasC = s.includes(','), hasD = s.includes('.');
      if (hasC && hasD) d = s.lastIndexOf(',') > s.lastIndexOf('.') ? ',' : '.';
      else if (hasC || hasD) {
        const sep = hasC ? ',' : '.';
        const parts = s.split(sep);
        // "1.234" e "1.234.567" sono migliaia; la virgola da sola è sempre decimale (all'italiana).
        // "0,005" non è mai «zero migliaia»: con lo zero davanti è un decimale.
        const thousands = parts.length > 2 || (sep === '.' && parts[1].length === 3 && !/^0+$/.test(parts[0]));
        d = thousands ? (sep === ',' ? '.' : ',') : sep;
      } else d = ',';
    }
    const thou = d === ',' ? '.' : ',';
    const [whole] = s.split(d);
    // Le migliaia vanno a gruppi di tre: "12,34,56" non è un importo.
    if (whole.includes(thou) && !new RegExp('^\\d{1,3}(\\' + thou + '\\d{3})+$').test(whole)) return null;
    const parts = s.split(thou).join('').split(d);
    if (parts.length > 2) return null;
    const intPart = parts[0] || '0';
    const frac = parts[1] || '';
    if (!/^\d+$/.test(intPart) || (frac && !/^\d+$/.test(frac))) return null;
    let cents = Number(intPart) * 100 + Number((frac + '00').slice(0, 2));
    // Oltre i centesimi: arrotondamento commerciale (la terza cifra ≥ 5 sale).
    if (frac.length > 2 && Number(frac[2]) >= 5) cents += 1;
    if (!Number.isSafeInteger(cents)) return null;
    return neg ? -cents : cents;
  }

  // Centesimi → "1.234,56 €" (sempre con i centesimi, segno meno se negativo).
  function fmt(cents, opts = {}) {
    const c = Math.trunc(Number(cents) || 0);
    const neg = c < 0;
    const abs = Math.abs(c);
    const eur = Math.trunc(abs / 100);
    const cc = abs % 100;
    const intStr = String(eur).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    let out = opts.noCents && cc === 0 ? intStr : intStr + ',' + String(cc).padStart(2, '0');
    if (opts.plain) return (neg ? '-' : '') + out;
    out += ' €';
    if (neg) return '−' + out;
    if (opts.sign && c > 0) return '+' + out;
    return out;
  }

  // Centesimi → "1234,56" per l'esportazione CSV (Excel italiano).
  function plain(cents) {
    const c = Math.trunc(cents);
    const abs = Math.abs(c);
    return (c < 0 ? '-' : '') + Math.trunc(abs / 100) + ',' + String(abs % 100).padStart(2, '0');
  }

  // Divisione intera arrotondata per eccesso (per le quote: meglio un centesimo in più).
  function ceilDiv(a, b) {
    if (b <= 0) return a;
    return Math.floor((a + b - 1) / b);
  }

  // Percentuale intera di a su b senza decimali (89 = 89%). null se b = 0.
  function pct(a, b) {
    if (!b) return null;
    return Math.trunc((a * 100) / b);
  }

  /* ---------- Date ---------- */

  const pad = (n) => String(n).padStart(2, '0');
  const iso = (y, m, d) => y + '-' + pad(m) + '-' + pad(d);
  const daysInMonth = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate(); // m: 1-12

  function today(now = new Date()) {
    return iso(now.getFullYear(), now.getMonth() + 1, now.getDate());
  }
  const monthOf = (date) => date.slice(0, 7);
  function monthAdd(ym, n) {
    let y = Number(ym.slice(0, 4)), m = Number(ym.slice(5, 7)) - 1 + n;
    y += Math.floor(m / 12); m = ((m % 12) + 12) % 12;
    return y + '-' + pad(m + 1);
  }
  const monthIndex = (ym) => Number(ym.slice(0, 4)) * 12 + Number(ym.slice(5, 7)) - 1;
  const monthDiff = (a, b) => monthIndex(b) - monthIndex(a);

  function validDate(y, m, d) {
    return y >= 1900 && y <= 2200 && m >= 1 && m <= 12 && d >= 1 && d <= daysInMonth(y, m);
  }

  // Data da estratto conto → 'AAAA-MM-GG'. Ordine italiano giorno/mese; numeri seriali di Excel.
  function parseDate(input) {
    if (input == null || input === '') return null;
    if (typeof input === 'number') {
      if (input < 20000 || input > 80000) return null;
      const dt = new Date(Date.UTC(1899, 11, 30) + Math.floor(input) * 86400000);
      return iso(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
    }
    const s = String(input).trim();
    let m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?:[ T].*)?$/);
    if (m) {
      const y = +m[1], mo = +m[2], d = +m[3];
      return validDate(y, mo, d) ? iso(y, mo, d) : null;
    }
    m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2}|\d{4})(?:\s.*)?$/);
    if (m) {
      let y = +m[3];
      if (m[3].length === 2) y += y < 70 ? 2000 : 1900;
      const d = +m[1], mo = +m[2];
      return validDate(y, mo, d) ? iso(y, mo, d) : null;
    }
    if (/^\d{5}(\.\d+)?$/.test(s)) return parseDate(Number(s));
    return null;
  }

  const MONTHS = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio',
    'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
  const WD = ['domenica', 'lunedì', 'martedì', 'mercoledì', 'giovedì', 'venerdì', 'sabato'];
  function monthLabel(ym, short) {
    const name = MONTHS[Number(ym.slice(5, 7)) - 1];
    return (short ? name.slice(0, 3) : name.charAt(0).toUpperCase() + name.slice(1)) + ' ' + ym.slice(0, 4);
  }
  function dayLabel(date, todayIso) {
    if (date === todayIso) return 'Oggi';
    const t = new Date(todayIso + 'T12:00:00Z');
    t.setUTCDate(t.getUTCDate() - 1);
    if (date === t.toISOString().slice(0, 10)) return 'Ieri';
    const dt = new Date(date + 'T12:00:00Z');
    return WD[dt.getUTCDay()].charAt(0).toUpperCase() + WD[dt.getUTCDay()].slice(1) + ' ' +
      dt.getUTCDate() + ' ' + MONTHS[dt.getUTCMonth()];
  }
  function shortDate(date) {
    return Number(date.slice(8, 10)) + ' ' + MONTHS[Number(date.slice(5, 7)) - 1].slice(0, 3) + ' ' + date.slice(0, 4);
  }

  return {
    parseCents, detectDecimal, fmt, plain, ceilDiv, pct,
    today, monthOf, monthAdd, monthDiff, monthIndex, daysInMonth, iso, parseDate,
    monthLabel, dayLabel, shortDate, MONTHS,
  };
});

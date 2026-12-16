/* Importazione dell'estratto conto: lettura CSV / tabelle, riconoscimento delle colonne,
   categorie suggerite e controllo dei doppioni. Funzioni pure, provate in tests/. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./money.js'));
  else root.Importer = factory(root.Money);
})(typeof self !== 'undefined' ? self : this, function (M) {
  'use strict';

  /* ---------- Testo ---------- */

  // Byte → testo: prima UTF-8, se non è valido Windows-1252 (molte banche italiane).
  function decode(bytes) {
    let text;
    try { text = new TextDecoder('utf-8', { fatal: true }).decode(bytes); }
    catch (e) { text = new TextDecoder('windows-1252').decode(bytes); }
    return text.replace(/^﻿/, '');
  }

  function detectDelimiter(text) {
    const lines = text.split(/\r?\n/).filter((l) => l.trim()).slice(0, 30);
    let best = ';', bestScore = -1;
    for (const d of [';', ',', '\t', '|']) {
      const counts = lines.map((l) => splitLine(l, d).length);
      const many = counts.filter((c) => c > 1);
      if (!many.length) continue;
      // Il separatore giusto dà lo stesso numero di colonne su molte righe.
      const freq = new Map();
      for (const c of many) freq.set(c, (freq.get(c) || 0) + 1);
      const [cols, n] = [...freq.entries()].sort((a, b) => b[1] - a[1] || b[0] - a[0])[0];
      const score = n * 10 + cols;
      if (score > bestScore) { bestScore = score; best = d; }
    }
    return best;
  }

  function splitLine(line, d) {
    return parseCSV(line, d)[0] || [];
  }

  // CSV con virgolette (RFC 4180): campi con separatori, a capo e "" raddoppiate.
  function parseCSV(text, delim) {
    const d = delim || detectDelimiter(text);
    const rows = [];
    let row = [], field = '', q = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (q) {
        if (ch === '"') {
          if (text[i + 1] === '"') { field += '"'; i++; } else q = false;
        } else field += ch;
      } else if (ch === '"' && field.trim() === '') { q = true; field = ''; }
      else if (ch === d) { row.push(field); field = ''; }
      else if (ch === '\n' || ch === '\r') {
        if (ch === '\r' && text[i + 1] === '\n') i++;
        row.push(field); rows.push(row); row = []; field = '';
      } else field += ch;
    }
    if (field !== '' || row.length) { row.push(field); rows.push(row); }
    return rows.map((r) => r.map((c) => c.trim())).filter((r) => r.some((c) => c !== ''));
  }

  const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', euro: '€', agrave: 'à', egrave: 'è', eacute: 'é', igrave: 'ì', ograve: 'ò', ugrave: 'ù' };
  function unescapeHTML(s) {
    return s.replace(/&(#x?[0-9a-f]+|\w+);/gi, (m, e) => {
      if (e[0] === '#') return String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10));
      return ENT[e.toLowerCase()] ?? m;
    });
  }

  // Tabelle HTML: diverse banche esportano un «.xls» che in realtà è una pagina web.
  function parseHTMLTable(html) {
    const rows = [];
    const trs = html.match(/<tr[\s\S]*?<\/tr>/gi) || [];
    for (const tr of trs) {
      const cells = [];
      tr.replace(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/gi, (m, inner) => {
        cells.push(unescapeHTML(inner.replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim());
        return m;
      });
      if (cells.some((c) => c)) rows.push(cells);
    }
    return rows;
  }

  // Che tipo di file è? 'xlsx' | 'xls-old' | 'html' | 'text'
  function sniff(bytes) {
    const b = bytes;
    if (b[0] === 0x50 && b[1] === 0x4b) return 'xlsx';
    if (b[0] === 0xd0 && b[1] === 0xcf && b[2] === 0x11 && b[3] === 0xe0) return 'xls-old';
    const head = decode(b.slice(0, 2048)).trimStart().slice(0, 200).toLowerCase();
    if (head.startsWith('<') && /<(html|table|tr|meta|!doctype)/.test(head)) return 'html';
    return 'text';
  }

  /* ---------- Colonne ---------- */

  const norm = (s) => String(s ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

  const RX = {
    date: /^(data( (operazione|contabile|op|registrazione|movimento|transazione|esecuzione))?|date|booking date|transaction date|giorno)$/,
    dateValuta: /^data valuta$|^valuta$|^value date$/,
    amount: /^(importo|importi|ammontare|amount|importo (eur|euro|in euro)|valore|totale|importo operazione|movimento)$/,
    debit: /^(dare|uscite|uscita|addebiti|addebito|importo addebito|addebiti eur|debit|addebiti euro|uscite eur)$/,
    credit: /^(avere|entrate|entrata|accrediti|accredito|importo accredito|accrediti eur|credit|accrediti euro|entrate eur)$/,
    desc: /^(descrizione|descrizione operazione|causale|descrizione estesa|dettagli|dettaglio|operazione|description|beneficiario|controparte|motivo|note|esercente|merchant|causale descrizione)$/,
  };

  // Trova la riga d'intestazione (le banche mettono spesso righe di titolo prima della tabella).
  function findHeader(rows) {
    let best = -1, bestScore = 0;
    for (let i = 0; i < Math.min(rows.length, 40); i++) {
      const cells = rows[i].map(norm);
      let score = 0;
      if (cells.some((c) => RX.date.test(c) || RX.dateValuta.test(c))) score += 2;
      if (cells.some((c) => RX.amount.test(c) || RX.debit.test(c) || RX.credit.test(c))) score += 2;
      if (cells.some((c) => RX.desc.test(c))) score += 1;
      if (score > bestScore) { bestScore = score; best = i; }
    }
    return bestScore >= 4 ? best : -1;
  }

  function looksDate(v) { return M.parseDate(v) != null; }
  function looksAmount(v) { return v !== '' && v != null && M.parseCents(v) != null && !looksDate(v); }

  // Mappa delle colonne: { date, amount, debit, credit, desc } (indici o -1).
  function detectColumns(rows) {
    const h = findHeader(rows);
    const header = h >= 0 ? rows[h].map(norm) : [];
    const body = rows.slice(h + 1);
    const width = Math.max(0, ...rows.map((r) => r.length));
    const find = (rx) => header.findIndex((c) => rx.test(c));
    // Per la descrizione si preferisce il testo più ricco: «descrizione» prima di «causale».
    const descPref = [/^descrizione (operazione|estesa)$/, /^descrizione$/, /^(dettagli|dettaglio|description|esercente|merchant|beneficiario|controparte)$/, RX.desc];
    let desc = -1;
    for (const rx of descPref) { desc = find(rx); if (desc >= 0) break; }
    const map = { header: h, date: find(RX.date), amount: find(RX.amount), debit: find(RX.debit), credit: find(RX.credit), desc };
    if (map.date < 0) map.date = find(RX.dateValuta);

    // Senza intestazione (o se manca qualcosa) si guardano i valori.
    const sample = body.slice(0, 50);
    const share = (i, f) => sample.length ? sample.filter((r) => f(r[i])).length / sample.length : 0;
    if (map.date < 0) {
      for (let i = 0; i < width; i++) if (share(i, looksDate) > 0.7) { map.date = i; break; }
    }
    if (map.amount < 0 && map.debit < 0 && map.credit < 0) {
      for (let i = 0; i < width; i++) {
        if (i === map.date) continue;
        if (share(i, looksAmount) > 0.7) { map.amount = i; break; }
      }
    }
    if (map.desc < 0) {
      let bestI = -1, bestLen = 0;
      for (let i = 0; i < width; i++) {
        if ([map.date, map.amount, map.debit, map.credit].includes(i)) continue;
        const len = sample.reduce((a, r) => a + (looksAmount(r[i]) || looksDate(r[i]) ? 0 : String(r[i] ?? '').length), 0);
        if (len > bestLen) { bestLen = len; bestI = i; }
      }
      map.desc = bestI;
    }
    return map;
  }

  // Righe del file → movimenti grezzi {line, date, cents (con segno), desc} + righe scartate.
  function buildRows(rows, map) {
    const body = rows.slice(map.header + 1);
    const col = (i) => body.map((r) => (i >= 0 ? r[i] : null));
    const decAmount = M.detectDecimal(map.amount >= 0 ? col(map.amount) : col(map.debit).concat(col(map.credit)));
    const ok = [], skipped = [];
    body.forEach((r, k) => {
      const line = map.header + 2 + k;
      const date = M.parseDate(r[map.date]);
      let cents = null;
      if (map.amount >= 0) cents = M.parseCents(r[map.amount], decAmount);
      else {
        const dv = r[map.debit] != null && r[map.debit] !== '' ? M.parseCents(r[map.debit], decAmount) : null;
        const cv = r[map.credit] != null && r[map.credit] !== '' ? M.parseCents(r[map.credit], decAmount) : null;
        if (dv != null || cv != null) cents = Math.abs(cv || 0) - Math.abs(dv || 0);
      }
      const desc = map.desc >= 0 ? String(r[map.desc] ?? '').replace(/\s+/g, ' ').trim() : '';
      if (!date || cents == null || cents === 0) {
        // Righe di saldo, totali o vuote: si saltano ma si contano.
        skipped.push({ line, raw: r.join(' · '), reason: !date ? 'data non valida' : cents === 0 ? 'importo zero' : 'importo non valido' });
        return;
      }
      ok.push({ line, date, cents, desc });
    });
    return { rows: ok, skipped, decimal: decAmount };
  }

  /* ---------- Categorie suggerite ---------- */

  const RULES = [
    ['in', 'stipendio', /stipendi|emolument|retribuz|salary|cedolino|busta paga/],
    ['in', 'entrate', /bonifico a (vostro|tuo) favore|accredito|rimborso|giroconto da|interessi creditori/],
    ['out', 'casa', /affitto|canone locaz|condominio|mutuo|rata mutuo|ikea|leroy|brico/],
    ['out', 'bollette', /enel|a2a|hera|iren|edison|acea|sorgenia|eni plenitude|plenitude|bolletta|tim |telecom|vodafone|wind|tre |iliad|fastweb|ho mobile|very mobile|kena|tari|gas |luce |acqua/],
    ['out', 'spesa', /esselunga|coop|conad|carrefour|lidl|eurospin|aldi|penny|pam |despar|md spa|in's|tigre|crai|sigma|famila|iper|bennet|naturasi|supermerc|alimentari|market/],
    ['out', 'trasporti', /benzin|carbur|distributore|eni station|eni |q8|tamoil|esso|ip |api |telepass|autostrad|trenitalia|italo|atm |atac|gtt |metro|parcheggi|uber|freenow|taxi|ryanair|easyjet|ita airways/],
    ['out', 'ristoranti', /ristor|pizzer|trattoria|osteria|bar |caffe|caffè|pub |mcdonald|burger|kfc|just eat|glovo|deliveroo|sushi|gelat|pasticc/],
    ['out', 'abbonamenti', /netflix|spotify|disney|dazn|prime video|amazon prime|apple\.com|icloud|google one|youtube|now tv|sky |abbonament|palestra|gym/],
    ['out', 'salute', /farmac|medic|dentist|ospedal|asl |ticket|ottic|parafarm|analisi/],
    ['out', 'svago', /amazon|zalando|decathlon|cinema|teatro|concert|ticketone|steam|playstation|nintendo|libreria|feltrinelli|mondadori|zara|h&m|primark|mediaworld|unieuro|shein/],
  ];

  // history: Map(descrizione normalizzata → catId) dagli import precedenti (impara dalle tue correzioni).
  function guessCategory(desc, kind, cats, history) {
    const key = normDesc(desc);
    if (history && history.has(kind + '|' + key)) {
      const id = history.get(kind + '|' + key);
      if (cats.some((c) => c.id === id)) return id;
    }
    const d = ' ' + String(desc || '').toLowerCase() + ' ';
    for (const [k, catKey, rx] of RULES) {
      if (k !== kind || !rx.test(d)) continue;
      const cat = cats.find((c) => c.kind === kind && c.key === catKey);
      if (cat) return cat.id;
    }
    const fallback = cats.find((c) => c.kind === kind && c.key === (kind === 'out' ? 'altro' : 'entrate')) || cats.find((c) => c.kind === kind);
    return fallback ? fallback.id : null;
  }

  /* ---------- Doppioni ---------- */

  // Descrizione ripulita: minuscole, spazi singoli, niente numeri di riferimento lunghi.
  function normDesc(s) {
    return norm(s).replace(/\b\d{6,}\b/g, '#').replace(/\s+/g, ' ').trim();
  }
  const dupKey = (date, signedCents, desc) => date + '|' + signedCents + '|' + normDesc(desc);
  const softKey = (date, signedCents) => date + '|' + signedCents;
  const signed = (t) => (t.kind === 'in' ? t.cents : -t.cents);

  // Segna i doppioni: «exact» = stessa data, importo e descrizione di un movimento già salvato;
  // «similar» = stessa data e importo di un movimento inserito a mano (descrizione diversa).
  // Le righe identiche dentro lo stesso file NON sono doppioni (due caffè lo stesso giorno):
  // si scartano solo tante quante ne esistono già.
  function markDuplicates(rows, existing) {
    const exact = new Map(), soft = new Map();
    for (const t of existing) {
      const k = dupKey(t.date, signed(t), t.desc || t.note || '');
      exact.set(k, (exact.get(k) || 0) + 1);
      if (t.src !== 'import') {
        const s = softKey(t.date, signed(t));
        soft.set(s, (soft.get(s) || 0) + 1);
      }
    }
    return rows.map((r) => {
      const k = dupKey(r.date, r.cents, r.desc);
      const n = exact.get(k) || 0;
      if (n > 0) { exact.set(k, n - 1); return { ...r, dup: 'exact' }; }
      const s = softKey(r.date, r.cents);
      const m = soft.get(s) || 0;
      if (m > 0) { soft.set(s, m - 1); return { ...r, dup: 'similar' }; }
      return { ...r, dup: null };
    });
  }

  return {
    decode, detectDelimiter, parseCSV, parseHTMLTable, sniff, findHeader, detectColumns, buildRows,
    guessCategory, normDesc, markDuplicates, dupKey, norm,
  };
});

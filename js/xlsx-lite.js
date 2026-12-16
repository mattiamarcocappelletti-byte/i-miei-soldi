/* Lettore minimo di file Excel .xlsx (primo foglio), senza librerie esterne.
   Un .xlsx è uno ZIP di file XML: si legge l'indice dello ZIP, si decomprime
   (DecompressionStream nel browser, zlib in Node) e si estraggono le celle. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.XlsxLite = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  async function browserInflate(bytes) {
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    return new Uint8Array(await new Response(stream).arrayBuffer());
  }

  function unzipIndex(buf) {
    const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
    let eocd = -1;
    for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65557); i--) {
      if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    }
    if (eocd < 0) throw new Error('File Excel non valido (ZIP senza indice).');
    const count = dv.getUint16(eocd + 10, true);
    let p = dv.getUint32(eocd + 16, true);
    const files = new Map();
    const td = new TextDecoder();
    for (let n = 0; n < count; n++) {
      if (dv.getUint32(p, true) !== 0x02014b50) throw new Error('File Excel danneggiato.');
      const method = dv.getUint16(p + 10, true);
      const csize = dv.getUint32(p + 20, true);
      const nameLen = dv.getUint16(p + 28, true);
      const extraLen = dv.getUint16(p + 30, true);
      const commLen = dv.getUint16(p + 32, true);
      const local = dv.getUint32(p + 42, true);
      const name = td.decode(buf.subarray(p + 46, p + 46 + nameLen));
      files.set(name, { method, csize, local });
      p += 46 + nameLen + extraLen + commLen;
    }
    return files;
  }

  async function readEntry(buf, entry, inflate) {
    const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
    const p = entry.local;
    const start = p + 30 + dv.getUint16(p + 26, true) + dv.getUint16(p + 28, true);
    const data = buf.subarray(start, start + entry.csize);
    const raw = entry.method === 0 ? data : await inflate(data);
    return new TextDecoder().decode(raw);
  }

  const unxml = (s) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (m, d) => String.fromCodePoint(+d)).replace(/&#x([0-9a-f]+);/gi, (m, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&amp;/g, '&');

  function textOf(xml) {
    let out = '';
    xml.replace(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g, (m, t) => { out += t; return m; });
    return unxml(out);
  }

  function colIndex(ref) {
    const letters = ref.match(/^[A-Z]+/)[0];
    let n = 0;
    for (const ch of letters) n = n * 26 + (ch.charCodeAt(0) - 64);
    return n - 1;
  }

  // Restituisce le righe del primo foglio come array di array (testi e numeri).
  async function read(bytes, inflate = browserInflate) {
    const buf = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    const files = unzipIndex(buf);
    const get = async (name) => (files.has(name) ? readEntry(buf, files.get(name), inflate) : null);

    const shared = [];
    const ss = await get('xl/sharedStrings.xml');
    if (ss) ss.replace(/<si>([\s\S]*?)<\/si>/g, (m, si) => { shared.push(textOf(si)); return m; });

    // Primo foglio nell'ordine della cartella di lavoro.
    let sheetPath = 'xl/worksheets/sheet1.xml';
    const wb = await get('xl/workbook.xml');
    const rels = await get('xl/_rels/workbook.xml.rels');
    if (wb && rels) {
      const first = wb.match(/<sheet\b[^>]*\br:id="([^"]+)"/) || wb.match(/<sheet\b[^>]*\bid="([^"]+)"/);
      if (first) {
        const rel = rels.match(new RegExp('<Relationship\\b[^>]*\\bId="' + first[1] + '"[^>]*>'));
        const target = rel && rel[0].match(/Target="([^"]+)"/);
        if (target) sheetPath = target[1].startsWith('/') ? target[1].slice(1) : 'xl/' + target[1].replace(/^\.\//, '');
      }
    }
    const sheet = await get(sheetPath);
    if (!sheet) throw new Error('Nel file Excel non trovo nessun foglio.');

    const rows = [];
    sheet.replace(/<row\b[^>]*>([\s\S]*?)<\/row>|<row\b[^>]*\/>/g, (m, inner) => {
      const row = [];
      if (inner) {
        inner.replace(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g, (mc, attrs, body) => {
          const r = attrs.match(/\br="([A-Z]+\d+)"/);
          const t = (attrs.match(/\bt="([^"]+)"/) || [])[1];
          const idx = r ? colIndex(r[1]) : row.length;
          let v = null;
          if (body) {
            const vm = body.match(/<v>([\s\S]*?)<\/v>/);
            if (t === 's' && vm) v = shared[Number(vm[1])] ?? '';
            else if (t === 'inlineStr') v = textOf(body);
            else if (t === 'str' || t === 'e') v = vm ? unxml(vm[1]) : '';
            else if (t === 'b') v = vm ? (vm[1] === '1' ? 'VERO' : 'FALSO') : '';
            else if (vm) { const num = Number(vm[1]); v = isFinite(num) ? num : unxml(vm[1]); }
          }
          while (row.length < idx) row.push('');
          row[idx] = v == null ? '' : typeof v === 'string' ? v.trim() : v;
          return mc;
        });
      }
      rows.push(row);
      return m;
    });
    return rows.filter((r) => r.some((c) => c !== '' && c != null));
  }

  return { read };
});

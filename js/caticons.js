/* Icone lineari 24 px per le categorie. I dati salvati restano invariati (campo «emoji»):
   qui si decide solo come disegnarle. Emoji sconosciuta → icona «etichetta». */
(function (root) {
  'use strict';
  const P = {
    '🏠': '<path d="M4 10.5 12 4l8 6.5V20h-5v-6H9v6H4Z"/>',
    '🛒': '<path d="M3 4h2l2.4 11h10.2L20 7H6.4"/><circle cx="9" cy="19.5" r="1.3"/><circle cx="17" cy="19.5" r="1.3"/>',
    '💡': '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3Z"/>',
    '🚗': '<path d="M4 16v-4l2-5h12l2 5v4Z"/><path d="M4 16v2.5h3V16M17 16v2.5h3V16M4 12h16M7.5 14h.01M16.5 14h.01"/>',
    '☕': '<path d="M5 9h11v5a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5Z"/><path d="M16 10.5h1.5a2.5 2.5 0 0 1 0 5H16M8.5 3v3M12 3v3"/>',
    '📺': '<rect x="3" y="7" width="18" height="12" rx="2"/><path d="m8 3 4 4 4-4"/>',
    '💊': '<path d="M4.9 19.1a5 5 0 0 1 0-7.07l7.07-7.07a5 5 0 0 1 7.07 7.07l-7.07 7.07a5 5 0 0 1-7.07 0Z"/><path d="m8.5 8.5 7 7"/>',
    '🎉': '<path d="m4 20 4.5-11 6.5 6.5Z"/><path d="M14 3.5v2M19 9h2M17 6.5 18.5 5M12.5 8c1-1.2 1-2.8 0-4"/>',
    '📦': '<path d="M3 7.5 12 3l9 4.5v9L12 21l-9-4.5Z"/><path d="m3 7.5 9 4.5 9-4.5M12 12v9"/>',
    '💼': '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5h6v2M3 12.5h18"/>',
    '➕': '<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>',
    '🍕': '<path d="M12 3 3.5 19.5c5.5 2 11.5 2 17 0Z"/><path d="M6 15.5c4 1.2 8 1.2 12 0M11 12h.01M13.5 16h.01"/>',
    '🎁': '<rect x="4" y="8" width="16" height="4" rx="1"/><path d="M5 12v8h14v-8M12 8v12M12 8c-1.5-4-6-3.5-4.5-.5M12 8c1.5-4 6-3.5 4.5-.5"/>',
    '✈️': '<path d="m2.5 11 19-7.5-6 17-3.5-7Z"/><path d="m12 13.5 4-4"/>',
    '🐶': '<circle cx="12" cy="13.5" r="6"/><path d="M7.5 10 5.5 4 3 9.5M16.5 10l2-6 2.5 5.5M10 13h.01M14 13h.01M11 16.5h2"/>',
    '👶': '<circle cx="12" cy="12.5" r="8"/><path d="M9.5 11.5h.01M14.5 11.5h.01M10 15.5c1.2 1 2.8 1 4 0M12 4.5c-1 1-1 2.2 0 3"/>',
    '📚': '<path d="M4 5h4v15H4ZM8 5h4v15H8ZM13.2 6.2l3.8-1 3.9 14.4-3.9 1Z"/>',
    '🏋️': '<path d="M3 9v6M6 7v10M18 7v10M21 9v6M6 12h12"/>',
    '👕': '<path d="M8.5 3.5 4 5.5l-1.5 5 3.5 1V21h12v-9.5l3.5-1-1.5-5-4.5-2c0 2-1.6 3.5-3.5 3.5S8.5 5.5 8.5 3.5Z"/>',
    '💻': '<rect x="4" y="5" width="16" height="11" rx="1.5"/><path d="M2 19.5h20"/>',
    '📱': '<rect x="6" y="2.5" width="12" height="19" rx="2.5"/><path d="M11 18.5h2"/>',
    '🎮': '<path d="M6.5 8h11A4.5 4.5 0 0 1 22 12.5v.5a3 3 0 0 1-5.4 1.8L15 13H9l-1.6 1.8A3 3 0 0 1 2 13v-.5A4.5 4.5 0 0 1 6.5 8Z"/><path d="M7 10.5v4M5 12.5h4M16 11.5h.01M18 13.5h.01"/>',
    '🚌': '<rect x="4" y="3" width="16" height="14" rx="2"/><path d="M4 11h16M8 17v3M16 17v3M8 14h.01M16 14h.01"/>',
    '⛽': '<path d="M4 21V5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v16M3 21h12M4 10h10"/><path d="M14 8l3 2v7a1.5 1.5 0 0 0 3 0V8l-3-3"/>',
    '🏥': '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M12 8v8M8 12h8"/>',
    '💄': '<path d="M8.5 21h7V11h-7Z"/><path d="M9.5 11V7l4.5-3.5V11"/>',
    '🎓': '<path d="m2 9 10-5 10 5-10 5Z"/><path d="M6 11v5c3.5 2.2 8.5 2.2 12 0v-5M22 9v6"/>',
    '🍷': '<path d="M8 3h8l-.8 6a3.2 3.2 0 0 1-6.4 0Z"/><path d="M12 12.5V21M8.5 21h7"/>',
    '🧾': '<path d="M6 3h12v18l-2-1.5-2 1.5-2-1.5-2 1.5-2-1.5L6 21Z"/><path d="M9 8h6M9 12h6M9 16h3.5"/>',
    '💰': '<path d="M9.5 3.5h5L13 7h-2Z"/><path d="M8.5 8C5.5 11 4 14 4 16c0 3 3 5 8 5s8-2 8-5c0-2-1.5-5-4.5-8Z"/><path d="M14 11.5h-3a1.5 1.5 0 0 0 0 3h2a1.5 1.5 0 0 1 0 3h-3M12 10v1.5M12 17.5V19"/>',
    '🛟': '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/><path d="m5.6 5.6 3.6 3.6M14.8 14.8l3.6 3.6M18.4 5.6l-3.6 3.6M9.2 14.8l-3.6 3.6"/>',
    '🏖️': '<path d="M12 4a8 8 0 0 1 8 8H4a8 8 0 0 1 8-8Z"/><path d="M12 12v8M3 20h18"/>',
    '🎯': '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
    '🚲': '<circle cx="5.5" cy="16.5" r="3.5"/><circle cx="18.5" cy="16.5" r="3.5"/><path d="M5.5 16.5 9 9h5.5l4 7.5M12 16.5 9 9M8 6h3"/>',
    '🏍️': '<circle cx="5" cy="16" r="3"/><circle cx="19" cy="16" r="3"/><path d="M5 16h7l3-6h3M8 10h4l3 6"/>',
    '🪴': '<path d="M7 14h10l-1.5 7h-7Z"/><path d="M12 14V9M12 9c0-3-2-5-5-5 0 3 2 5 5 5ZM12 11.5c0-3 2-5 5-5 0 3-2 5-5 5Z"/>',
    '🔧': '<path d="M14.5 6.5a4 4 0 0 0-5 5L4 17l3 3 5.5-5.5a4 4 0 0 0 5-5L15 12l-2.5-.5L12 9Z"/>',
    '🐱': '<path d="M5 20v-9L4 4l4 3h8l4-3-1 7v9Z"/><path d="M9.5 13h.01M14.5 13h.01M11 16.5h2"/>',
    '⚽': '<circle cx="12" cy="12" r="9"/><path d="m12 7.5 4 3-1.5 4.5h-5L8 10.5Z"/><path d="M12 3v4.5M21 10.5h-5M3 10.5h5M9.5 15 7 19.5M14.5 15l2.5 4.5"/>',
    '🎵': '<circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/><path d="M9 18V5l11-2v13"/>',
  };
  const FALLBACK = '<path d="M3 12V4a1 1 0 0 1 1-1h8l9 9-9 9Z"/><circle cx="7.5" cy="7.5" r="1.5"/>';
  function svg(emoji, size) {
    const s = size || 22;
    return '<svg class="cat-ico" width="' + s + '" height="' + s + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (P[emoji] || FALLBACK) + '</svg>';
  }
  root.CatIcons = { svg, has: (e) => !!P[e], list: Object.keys(P) };
})(typeof window !== 'undefined' ? window : globalThis);

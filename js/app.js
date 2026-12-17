/* I miei soldi — interfaccia. I calcoli stanno in calc.js e money.js (provati in tests/). */
(function () {
  'use strict';
  const M = window.Money, C = window.Calc, I = window.Importer;
  const VERSION = '1.2.2';

  /* ---------- Utilità ---------- */
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ESC[c]);
  const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2, 10));
  const fmt = M.fmt;

  const S = { tx: [], cats: [], recs: [], goals: [], kv: {} };
  let TODAY = M.today();
  let ym = M.monthOf(TODAY);
  let view = 'home';
  const ui = { movMode: 'list', movKind: 'all', movCat: null, query: '', focus: null, cmpSame: true };

  const DEFAULT_CATS = [
    ['casa', 'Casa', '🏠', 1, 'out'], ['spesa', 'Spesa', '🛒', 2, 'out'], ['bollette', 'Bollette', '💡', 3, 'out'],
    ['trasporti', 'Trasporti', '🚗', 4, 'out'], ['ristoranti', 'Bar e ristoranti', '☕', 5, 'out'],
    ['abbonamenti', 'Abbonamenti', '📺', 6, 'out'], ['salute', 'Salute', '💊', 7, 'out'],
    ['svago', 'Svago e shopping', '🎉', 8, 'out'], ['altro', 'Altro', '📦', 0, 'out'],
    ['stipendio', 'Stipendio', '💼', 3, 'in'], ['entrate', 'Altre entrate', '➕', 0, 'in'],
  ];
  const EMOJI = ['🏠', '🛒', '💡', '🚗', '☕', '📺', '💊', '🎉', '📦', '💼', '➕', '🍕', '🎁', '✈️', '🐶', '👶',
    '📚', '🏋️', '👕', '💻', '📱', '🎮', '🚌', '⛽', '🏥', '💄', '🎓', '🍷', '🧾', '💰', '🛟', '🏖️',
    '🎯', '🚲', '🏍️', '🪴', '🔧', '🐱', '⚽', '🎵'];
  const FREQ = [[1, 'Ogni mese'], [2, 'Ogni 2 mesi'], [3, 'Ogni 3 mesi'], [6, 'Ogni 6 mesi'], [12, 'Ogni anno']];

  // Icone lineari 24 px (stesso tratto ovunque) al posto delle emoji nei comandi e negli avvisi
  const ICONS = {
    flask: '<path d="M9 3h6M10 3v6L4.5 18.5A1.7 1.7 0 0 0 6 21h12a1.7 1.7 0 0 0 1.5-2.5L14 9V3"/><path d="M7 15h10"/>',
    alert: '<path d="M12 4 2.8 19.5a1 1 0 0 0 .9 1.5h16.6a1 1 0 0 0 .9-1.5L12 4Z"/><path d="M12 10v4.5M12 17.5v.01"/>',
    stop: '<circle cx="12" cy="12" r="9"/><path d="M8.5 8.5l7 7"/>',
    save: '<path d="M5 3h11l3 3v13a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V3Z"/><path d="M8 3v5h7V3M8 21v-6h8v6"/>',
    phone: '<rect x="6" y="2.5" width="12" height="19" rx="2.5"/><path d="M11 18.5h2"/>',
    bank: '<path d="M3 9.5 12 4l9 5.5M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 20.5h18"/>',
    coins: '<ellipse cx="9" cy="7" rx="6" ry="2.5"/><path d="M3 7v4c0 1.4 2.7 2.5 6 2.5s6-1.1 6-2.5V7"/><path d="M9 16.5c-3.3 0-6-1.1-6-2.5M21 13c0 1.4-2.7 2.5-6 2.5s-6-1.1-6-2.5v4c0 1.4 2.7 2.5 6 2.5s6-1.1 6-2.5v-4Z"/><path d="M15 10.5c3.3 0 6 1.1 6 2.5"/>',
    close: '<path d="M6 6l12 12M18 6 6 18"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8v.01"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    tag: '<path d="M3 12V4a1 1 0 0 1 1-1h8l9 9-9 9-9-9Z"/><circle cx="7.5" cy="7.5" r="1.5"/>',
    repeat: '<path d="M17 2l4 4-4 4"/><path d="M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4"/><path d="M21 13v2a3 3 0 0 1-3 3H3"/>',
    download: '<path d="M12 3v12M7 10l5 5 5-5M4 19h16"/>',
    upload: '<path d="M12 15V3M7 8l5-5 5 5M4 19h16"/>',
    restore: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5M12 7v5l3 2"/>',
    lock: '<rect x="4.5" y="10.5" width="15" height="10" rx="2"/><path d="M8 10.5V7a4 4 0 0 1 8 0v3.5"/>',
    trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
    target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
    file: '<path d="M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8l-5-5Z"/><path d="M14 3v5h5M9 13h6M9 17h6"/>',
    pencil: '<path d="M4 20h4L19 9l-4-4L4 16v4Z"/><path d="m13.5 6.5 4 4"/>',
    check: '<path d="M5 12.5 9.5 17 19 7.5"/>',
    chev: '<path d="M9 6l6 6-6 6"/>',
    inArrow: '<path d="M17 7 7 17M15 17H7V9"/>',
    outArrow: '<path d="M7 17 17 7M9 7h8v8"/>',
    balance: '<path d="M12 4v16M5 8h14M5 8l-3 6a3 3 0 0 0 6 0ZM19 8l-3 6a3 3 0 0 0 6 0ZM8 20h8"/>',
    arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  };
  const ico = (n, size = 24) => `<svg class="svg-ico" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n] || ''}</svg>`;

  const catById = (id) => S.cats.find((c) => c.id === id);
  const color = (c) => `var(--s${c ? c.color : 0})`;
  const badge = (c, extra = '') => `<span class="badge ${extra}" style="--c:${color(c)}">${window.CatIcons.svg(c ? c.emoji : '', 22)}</span>`;
  const catsOf = (kind) => S.cats.filter((c) => c.kind === kind).sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  const hasDemo = () => S.tx.some((t) => t.demo) || S.recs.some((r) => r.demo) || S.goals.some((g) => g.demo);

  // Importo grande: «1.234» + «,56 €» più piccolo.
  function bigAmount(cents) {
    const s = fmt(cents);
    const i = s.lastIndexOf(',');
    return `${esc(s.slice(0, i))}<span class="cents">${esc(s.slice(i))}</span>`;
  }

  /* ---------- Salvataggio ---------- */
  async function save(store, items) {
    const arr = Array.isArray(items) ? items : [items];
    for (const it of arr) {
      const list = S[store];
      const i = list.findIndex((x) => x.id === it.id);
      if (i >= 0) list[i] = it; else list.push(it);
    }
    await DB.put(store, arr);
    askPersist();
  }
  async function remove(store, ids) {
    const arr = Array.isArray(ids) ? ids : [ids];
    S[store] = S[store].filter((x) => !arr.includes(x.id));
    await DB.del(store, arr);
  }
  async function setKV(k, v) { S.kv[k] = v; await DB.setKV(k, v); }

  let persistAsked = false;
  function askPersist() {
    // Chiede al browser di non cancellare i dati quando lo spazio scarseggia.
    if (persistAsked || !navigator.storage || !navigator.storage.persist) return;
    persistAsked = true;
    navigator.storage.persist().catch(() => {});
  }

  function ensureDefaultCats() {
    if (S.cats.length) return [];
    const out = DEFAULT_CATS.map(([key, name, emoji, col, kind], i) => ({ id: uid(), key, name, emoji, color: col, kind, budget: 0, order: i }));
    S.cats = out;
    return out;
  }

  /* ---------- Ricorrenti automatiche ---------- */
  async function runRecurring() {
    const due = C.dueRecurring(S, TODAY).filter((d) => d.rec.auto);
    if (!due.length) return 0;
    const txs = due.map((d) => ({
      id: uid(), date: d.date, cents: d.rec.cents, kind: d.rec.kind, catId: d.rec.catId, note: d.rec.name,
      src: 'recurring', recKey: d.key, demo: d.rec.demo || undefined, createdAt: Date.now(),
    }));
    await save('tx', txs);
    return txs.length;
  }

  /* ---------- Tema ---------- */
  // Stile neon: l'app è sempre scura (l'opzione Tema non c'è più).
  function applyTheme() {
    document.documentElement.dataset.theme = 'dark';
    $('meta[name="theme-color"]').setAttribute('content', '#07070F');
  }

  /* ---------- Foglio dal basso ---------- */
  const wrap = $('#sheetWrap'), sheet = $('#sheet');
  let sheetClose = null, sheetHistory = false, pendingBack = false, ignorePop = false;
  function openSheet({ title, body, foot = '', tall = false, onClose = null, head = null, cls = '' }) {
    sheet.className = 'sheet' + (tall ? ' tall' : '') + (cls ? ' ' + cls : '');
    sheet.innerHTML = `<div class="sheet-head">${head || `<h3>${esc(title)}</h3>`}<button class="icon-btn" data-close aria-label="Chiudi">${ico('close')}</button></div>
      <div class="sheet-body">${body}</div>${foot ? `<div class="sheet-foot">${foot}</div>` : ''}`;
    sheet.setAttribute('aria-label', title);
    if (wrap.hidden) {
      wrap.hidden = false;
      document.body.style.overflow = 'hidden';
      if (pendingBack) pendingBack = false; // riapro subito: riuso la voce di cronologia
      else if (!sheetHistory) { history.pushState({ sheet: 1 }, ''); sheetHistory = true; }
    }
    sheetClose = onClose;
    return sheet;
  }
  function closeSheet(fromPop) {
    if (wrap.hidden) return;
    wrap.hidden = true;
    sheet.innerHTML = '';
    document.body.style.overflow = '';
    const cb = sheetClose; sheetClose = null;
    if (fromPop) sheetHistory = false;
    else if (sheetHistory) {
      // Tolgo la voce del foglio dalla cronologia (tasto Indietro di Android),
      // ma solo se non se ne apre subito un altro.
      pendingBack = true;
      setTimeout(() => {
        if (!pendingBack || !wrap.hidden) return;
        pendingBack = false; sheetHistory = false; ignorePop = true;
        history.back();
      }, 0);
    }
    if (cb) cb();
  }
  window.addEventListener('popstate', () => {
    if (ignorePop) { ignorePop = false; return; }
    if (!wrap.hidden) closeSheet(true);
  });
  wrap.addEventListener('click', (e) => { if (e.target.closest('[data-close]')) closeSheet(); });

  function confirmSheet(title, text, okLabel = 'Conferma', danger = false) {
    return new Promise((resolve) => {
      let answered = false;
      openSheet({
        title,
        body: `<p style="margin:0">${text}</p>`,
        foot: `<div class="btn-row"><button class="btn" data-no>Annulla</button><button class="btn ${danger ? 'danger' : 'dark'}" data-yes>${esc(okLabel)}</button></div>`,
        onClose: () => { if (!answered) resolve(false); },
      });
      $('[data-no]', sheet).onclick = () => closeSheet();
      $('[data-yes]', sheet).onclick = () => { answered = true; closeSheet(); resolve(true); };
    });
  }

  /* ---------- Avvisi ---------- */
  let toastTimer = null;
  function toast(msg, action, ms = 3800) {
    const el = $('#toast');
    el.innerHTML = `<span>${esc(msg)}</span>${action ? `<button>${esc(action.label)}</button>` : ''}`;
    el.hidden = false;
    if (action) $('button', el).onclick = () => { el.hidden = true; action.fn(); };
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.hidden = true; }, ms);
  }

  /* ---------- Navigazione ---------- */
  function setView(v) {
    view = v;
    $$('.tab').forEach((t) => t.classList.toggle('active', t.dataset.view === v));
    $$('.view').forEach((s) => { s.hidden = s.id !== 'view-' + v; });
    $('#monthNav').style.visibility = v === 'home' || v === 'mov' ? 'visible' : 'hidden';
    if (location.hash !== '#' + v) history.replaceState(history.state, '', '#' + v);
    render();
    window.scrollTo(0, 0);
  }
  $$('.tab').forEach((t) => t.addEventListener('click', () => setView(t.dataset.view)));
  $('#addBtn').addEventListener('click', () => openTxSheet());
  $('#prevMonth').addEventListener('click', () => { ym = M.monthAdd(ym, -1); ui.focus = null; render(); });
  $('#nextMonth').addEventListener('click', () => { ym = M.monthAdd(ym, 1); ui.focus = null; render(); });
  $('#monthLabel').addEventListener('click', () => { ym = M.monthOf(TODAY); render(); });

  function render() {
    const lbl = $('#monthLabel');
    lbl.textContent = M.monthLabel(ym);
    lbl.classList.toggle('past', ym !== M.monthOf(TODAY));
    if (view === 'home') renderHome();
    else if (view === 'mov') renderMov();
    else if (view === 'goals') renderGoals();
    else renderMore();
  }

  /* ---------- Righe movimento ---------- */
  // Importo con segno + / − e freccia: entrate e uscite non si distinguono solo dal colore
  function amtHTML(kind, cents) {
    const inc = kind === 'in';
    return `<div class="amt num ${inc ? 'in' : 'out'}"><span class="amt-ico">${ico(inc ? 'inArrow' : 'outArrow', 14)}</span>${inc ? '+' : '−'}${esc(fmt(cents).replace('−', ''))}</div>`;
  }
  function txRow(t) {
    const c = catById(t.catId);
    const title = t.note || t.desc || (c ? c.name : 'Movimento');
    const tags = [];
    if (t.demo) tags.push('<span class="tag demo">Esempio</span>');
    if (t.src === 'recurring') tags.push(`<span class="tag">${ico('repeat', 12)} Ricorrente</span>`);
    if (t.src === 'import') tags.push('<span class="tag">Importato</span>');
    return `<button class="row" data-tx="${t.id}">${badge(c)}
      <div class="main"><div class="title">${esc(title)}</div><div class="sub">${esc(c ? c.name : 'Senza categoria')}${tags.join('')}</div></div>
      ${amtHTML(t.kind, t.cents)}</button>`;
  }
  function bindTxRows(root) {
    $$('[data-tx]', root).forEach((b) => b.addEventListener('click', () => openTxSheet(S.tx.find((t) => t.id === b.dataset.tx))));
  }

  /* ---------- HOME ---------- */
  function renderHome() {
    const el = $('#view-home');
    if (!S.kv.onboarded) { el.innerHTML = welcomeHTML(); bindWelcome(el); return; }
    const nowYm = M.monthOf(TODAY);
    const sum = C.summary(S, ym, TODAY);
    const parts = [];

    if (hasDemo()) {
      parts.push(`<div class="banner demo"><span class="ico">${ico('flask')}</span><div class="grow"><b>Stai vedendo dati di esempio</b><span class="small muted">Sono segnati «Esempio». Le tue voci restano.</span></div><button class="btn small dark" id="dropDemo">Elimina</button></div>`);
    }

    // Hero: anello luminoso con la quota usata e, al centro, quanto puoi ancora spendere
    const RC = 2 * Math.PI * 86;
    const ringHTML = (pct, level, k, amountCents, sub, empty) => `<div class="ring-hero" data-level="${level}">
        <svg viewBox="0 0 200 200" aria-hidden="true"><circle class="rh-track" cx="100" cy="100" r="86"/>
        <circle class="rh-fill" id="heroRing" cx="100" cy="100" r="86" stroke-dasharray="${RC.toFixed(2)}" stroke-dashoffset="${RC.toFixed(2)}" data-pct="${pct}"/></svg>
        <div class="rh-center"><div class="rh-k">${k}</div>
        <div class="hero-amount num ${amountCents < 0 ? 'neg' : ''}" ${empty ? '' : `id="heroAmt" data-to="${amountCents}"`}>${empty ? '—' : bigAmount(amountCents)}</div>
        ${sub ? `<div class="rh-sub">${sub}</div>` : ''}</div></div>`;
    let hero;
    if (ym < nowYm) {
      const left = sum.balance - sum.goalsDeposited;
      const pct = sum.income > 0 ? Math.max(0, Math.min(100, M.pct(sum.expense, sum.income) || 0)) : 0;
      hero = `<section class="hero" aria-label="Riepilogo del mese"><div class="hero-top"><span class="eyebrow">${esc(M.monthLabel(ym))} · chiuso</span></div>
        ${ringHTML(pct, 'ok', 'Ti è rimasto', left, 'a fine mese', false)}
        <div class="hero-foot">Entrate − uscite${sum.goalsDeposited ? ' − risparmi versati' : ''}${sum.income > 0 ? ` · speso il ${pct}% delle entrate` : ''}</div></section>`;
    } else if (sum.mode === 'none') {
      hero = `<section class="hero" aria-label="Riepilogo del mese"><div class="hero-top"><span class="eyebrow">${esc(M.monthLabel(ym))}</span></div>
        ${ringHTML(0, 'ok', 'Puoi ancora spendere', 0, '', true)}
        <div class="hero-empty">Aggiungi un'entrata (per esempio lo stipendio) oppure imposta i budget delle categorie: poi te lo calcolo io.
        <div class="btn-row"><button class="btn primary" id="heroIncome">${ico('plus', 20)} Entrata</button><button class="btn" id="heroBudget">Imposta budget</button></div></div></section>`;
    } else {
      const base = sum.mode === 'income' ? sum.income + sum.upcomingIn : sum.budgetTotal;
      const used = base - sum.available;
      const usedPct = Math.max(0, Math.min(100, M.pct(used, base) || 0));
      const level = sum.available < 0 || usedPct >= 100 ? 'over' : usedPct >= 80 ? 'warn' : 'ok';
      const future = ym > nowYm;
      let sub;
      if (future) sub = 'previsione';
      else if (sum.available < 0) sub = 'sei oltre di ' + esc(fmt(-sum.available));
      else if (sum.available === 0) sub = 'previsto finito';
      else sub = `≈ <b class="num">${esc(fmt(sum.perDay))}</b> al giorno`;
      const foot = sum.mode === 'income' ? `Usato il <b class="num">${usedPct}%</b> delle entrate` : `Usato il <b class="num">${usedPct}%</b> dei budget`;
      hero = `<section class="hero" aria-label="Riepilogo del mese"><div class="hero-top"><span class="eyebrow">${esc(M.monthLabel(ym))}${future ? ' · previsione' : ''}</span><button class="hero-how" id="howBtn">${ico('info', 18)}<span>Come lo calcolo</span></button></div>
        ${ringHTML(usedPct, level, future ? 'Potrai spendere' : 'Puoi ancora spendere', sum.available, sub, false)}
        <div class="hero-foot">${foot}${!future && sum.daysLeft ? ` · ${sum.daysLeft} ${sum.daysLeft === 1 ? 'giorno rimasto' : 'giorni rimasti'}` : ''}</div></section>`;
    }
    parts.push(hero);

    parts.push(`<div class="stats">
      <div class="stat in"><div class="stat-k"><span class="stat-ico">${ico('inArrow', 16)}</span>Entrate</div><div class="stat-v num">+${esc(fmt(sum.income))}</div></div>
      <div class="stat out"><div class="stat-k"><span class="stat-ico">${ico('outArrow', 16)}</span>Uscite</div><div class="stat-v num">−${esc(fmt(sum.expense).replace('−', ''))}</div></div>
      <div class="stat bal ${sum.balance < 0 ? 'neg' : ''}"><div class="stat-k"><span class="stat-ico">${ico('balance', 16)}</span>Saldo</div><div class="stat-v num">${esc(fmt(sum.balance, { sign: true }))}</div></div></div>`);

    // Da confermare
    const toConfirm = sum.pending.filter((p) => p.due && !p.rec.auto);
    if (toConfirm.length) {
      parts.push(`<div class="section-title"><h2>Da confermare</h2></div><div class="card flush list">${toConfirm.map((p) => {
        const c = catById(p.rec.catId);
        return `<div class="row">${badge(c)}<div class="main"><div class="title">${esc(p.rec.name)}</div><div class="sub">Scadenza ${esc(M.shortDate(p.date))} · ${esc(fmt(p.rec.cents))}</div></div>
          <button class="btn small ghost" data-skip="${p.key}">Salta</button><button class="btn small dark" data-confirm="${p.key}">Registra</button></div>`;
      }).join('')}</div>`);
    }

    // Avvisi budget
    const bud = C.budgets(S, ym);
    const alerts = bud.filter((b) => b.level === 'over' || b.level === 'warn');
    for (const a of alerts.slice(0, 3)) {
      const over = a.level === 'over';
      parts.push(`<div class="banner ${over ? 'danger' : 'warn'}"><span class="ico">${ico(over ? 'stop' : 'alert')}</span><div class="grow"><b>${esc(a.cat.name)}: ${over ? 'budget superato' : 'sei all\'' + a.pct + '% del budget'}</b>
        <span class="small">${over ? 'Oltre di ' + esc(fmt(-a.left)) : 'Restano ' + esc(fmt(a.left))} su ${esc(fmt(a.budget))}</span></div></div>`);
    }

    // Budget
    if (bud.length) {
      parts.push(`<div class="section-title"><h2>Budget del mese</h2><button class="link" id="editBudgets">Modifica</button></div>
        <div class="card flush">${bud.map(budgetRow).join('')}</div>`);
    }

    // In arrivo
    const coming = sum.pending.filter((p) => !p.due);
    if (coming.length) {
      parts.push(`<div class="section-title"><h2>In arrivo</h2><button class="link" id="goRecs">Ricorrenti</button></div><div class="card flush list">${coming.slice(0, 6).map((p) => {
        const c = catById(p.rec.catId);
        return `<div class="row">${badge(c)}<div class="main"><div class="title">${esc(p.rec.name)}</div><div class="sub">${esc(M.dayLabel(p.date, TODAY))}${p.rec.auto ? ' · automatica' : ' · da confermare'}${p.rec.demo ? '<span class="tag demo">Esempio</span>' : ''}</div></div>
          ${amtHTML(p.rec.kind, p.rec.cents)}</div>`;
      }).join('')}</div>`);
    }

    // Ultimi movimenti
    const last = C.inMonth(S.tx, ym).sort(byDateDesc).slice(0, 5);
    parts.push(`<div class="section-title"><h2>Ultimi movimenti</h2>${last.length ? '<button class="link" id="seeAll">Vedi tutti</button>' : ''}</div>`);
    parts.push(last.length ? `<div class="card flush list">${last.map(txRow).join('')}</div>`
      : `<div class="card empty"><div class="big">${ico('coins', 40)}</div>Nessun movimento a ${esc(M.monthLabel(ym).toLowerCase())}.<br>Tocca <b>+</b> per aggiungere una spesa.</div>`);

    // Promemoria backup
    const lb = S.kv.lastBackup;
    if (S.tx.some((t) => !t.demo) && (!lb || Date.now() - lb > 30 * 86400000)) {
      parts.push(`<div class="banner" style="background:var(--surface);border:1px solid var(--border)"><span class="ico">${ico('save')}</span><div class="grow"><b>${lb ? 'Ultimo backup più di 30 giorni fa' : 'Non hai ancora fatto un backup'}</b><span class="small muted">I dati sono solo su questo telefono.</span></div><button class="btn small dark" id="doBackup">Backup</button></div>`);
    }

    el.innerHTML = parts.join('');
    animateHero(el);
    bindTxRows(el);
    const on = (id, fn) => { const b = $('#' + id, el); if (b) b.onclick = fn; };
    on('dropDemo', removeDemo);
    on('howBtn', () => openHowSheet(sum));
    on('heroIncome', () => openTxSheet(null, { kind: 'in' }));
    on('heroBudget', openCatsSheet);
    on('editBudgets', openCatsSheet);
    on('goRecs', openRecsSheet);
    on('seeAll', () => setView('mov'));
    on('doBackup', doBackup);
    $$('[data-budget]', el).forEach((b) => b.onclick = () => openCatEdit(catById(b.dataset.budget)));
    $$('[data-confirm]', el).forEach((b) => b.onclick = () => {
      const p = toConfirm.find((x) => x.key === b.dataset.confirm);
      openTxSheet(null, { kind: p.rec.kind, cents: p.rec.cents, catId: p.rec.catId, date: p.date, note: p.rec.name, recKey: p.key, src: 'recurring', demo: p.rec.demo });
    });
    $$('[data-skip]', el).forEach((b) => b.onclick = async () => {
      const p = toConfirm.find((x) => x.key === b.dataset.skip);
      const rec = { ...p.rec, skipped: [...(p.rec.skipped || []), p.ym] };
      await save('recs', rec);
      render();
      toast(`${rec.name} saltata per ${M.monthLabel(p.ym).toLowerCase()}`);
    });
  }

  // Saldo che scorre fino al valore, anello che si riempie, impulso di luce dopo un salvataggio.
  // Solo presentazione: i valori mostrati sono sempre centesimi interi formattati.
  const anim = { amt: {}, ring: {} };
  const reduceMotion = () => window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  function animateHero(el) {
    const ring = $('#heroRing', el), amt = $('#heroAmt', el), hero = $('.hero', el);
    const key = ym;
    if (ring) {
      const RC = 2 * Math.PI * 86, to = Number(ring.dataset.pct) || 0;
      const from = anim.ring[key] ?? 0;
      ring.style.strokeDashoffset = String(RC * (1 - from / 100));
      ring.getBoundingClientRect();
      requestAnimationFrame(() => { ring.style.strokeDashoffset = String(RC * (1 - to / 100)); });
      anim.ring[key] = to;
    }
    if (amt) {
      const to = Number(amt.dataset.to) || 0;
      const from = anim.amt[key] ?? 0;
      anim.amt[key] = to;
      if (from !== to && !reduceMotion()) {
        const t0 = performance.now(), D = 600;
        const step = (now) => {
          const k = Math.min(1, (now - t0) / D), e = 1 - Math.pow(1 - k, 3);
          const v = Math.round(from + (to - from) * e);
          amt.innerHTML = bigAmount(v);
          if (k < 1 && amt.isConnected) requestAnimationFrame(step);
        };
        amt.innerHTML = bigAmount(from);
        requestAnimationFrame(step);
      }
    }
    if (hero && ui.pulse) {
      hero.dataset.pulse = ui.pulse;
      hero.classList.add('pulse');
      ui.pulse = null;
    }
  }

  function budgetRow(b) {
    const w = Math.min(100, b.pct || 0);
    const note = b.level === 'over' ? `<div class="budget-note over">${ico('stop', 16)} Superato di ${esc(fmt(-b.left))}</div>`
      : b.level === 'warn' ? `<div class="budget-note warn">${ico('alert', 16)} Attenzione: ${b.pct}% usato</div>` : '';
    return `<button class="budget" data-budget="${b.cat.id}"><div class="budget-top">${badge(b.cat)}<span class="name">${esc(b.cat.name)}</span>
      <span class="budget-v num"><b>${esc(fmt(b.spent))}</b> / ${esc(fmt(b.budget, { noCents: true }))}</span></div>
      <div class="bar ${b.level}" role="progressbar" aria-valuenow="${b.pct}" aria-valuemin="0" aria-valuemax="100" aria-label="${esc(b.cat.name)}: ${b.pct}% del budget"><i style="width:${w}%"></i></div>${note}</button>`;
  }

  function openHowSheet(sum) {
    const line = (k, v, sign, strong) => `<div class="row" style="padding:10px 2px;min-height:0"><div class="main">${k}</div><div class="amt num" style="${strong ? 'font-size:18px' : 'font-weight:700'}">${sign}${esc(fmt(v))}</div></div>`;
    const rows = [];
    if (sum.mode === 'income') {
      rows.push(line('Entrate registrate', sum.income, '+ '));
      if (sum.upcomingIn) rows.push(line('Entrate ricorrenti in arrivo', sum.upcomingIn, '+ '));
    } else rows.push(line('Totale dei budget del mese', sum.budgetTotal, ''));
    rows.push(line('Uscite registrate', sum.expense, '− '));
    if (sum.upcomingOut) rows.push(line('Ricorrenti ancora da pagare', sum.upcomingOut, '− '));
    if (sum.goalsDeposited) rows.push(line('Già messo negli obiettivi', sum.goalsDeposited, '− '));
    if (sum.goalsLeft) rows.push(line('Quote obiettivi ancora da mettere da parte', sum.goalsLeft, '− '));
    rows.push(`<div style="border-top:2px solid var(--text);margin-top:2px"></div>`);
    rows.push(line('<b>Puoi ancora spendere</b>', sum.available, '', true));
    const pend = sum.pending.filter((p) => p.rec.kind === 'out');
    openSheet({
      title: 'Come lo calcolo',
      body: `<div class="card" style="padding:4px 14px">${rows.join('')}</div>
        ${sum.perDay != null ? `<p class="small muted" style="margin:0">Diviso per i ${sum.daysLeft} giorni rimasti (oggi compreso) fa circa ${esc(fmt(sum.perDay))} al giorno.</p>` : ''}
        ${pend.length ? `<div class="field"><span class="lbl">Ricorrenti ancora da pagare</span><div class="card flush list">${pend.map((p) => `<div class="row" style="min-height:48px"><div class="main"><div class="title">${esc(p.rec.name)}</div><div class="sub">${esc(M.shortDate(p.date))}</div></div><div class="amt num">${esc(fmt(p.rec.cents))}</div></div>`).join('')}</div></div>` : ''}
        <p class="small muted" style="margin:0">Tutti i conti sono fatti in centesimi interi: niente errori di arrotondamento.</p>`,
    });
  }

  /* ---------- Benvenuto ---------- */
  function welcomeHTML() {
    return `<div class="card welcome"><div><span class="tag ok">Benvenuto</span><h1>I tuoi soldi, chiari ogni giorno.</h1></div>
      <p>Prima di iniziare, ecco dove finiscono i tuoi dati:</p>
      <ul>
        <li><span class="ico">${ico('phone')}</span><span><b>Solo su questo telefono</b>, nella memoria del browser (IndexedDB). Niente server, niente account, niente cloud.</span></li>
        <li><span class="ico">${ico('bank')}</span><span><b>Nessun collegamento alla banca</b>: non ti chiederò mai password, IBAN o numeri di carta. L'estratto conto lo importi tu da un file.</span></li>
        <li><span class="ico">${ico('save')}</span><span><b>Fai un backup ogni tanto</b>: se cancelli i dati del browser o cambi telefono, il backup è l'unico modo per recuperarli.</span></li>
      </ul>
      <button class="btn primary block" id="startEmpty">Inizia da zero</button>
      <button class="btn block" id="startDemo">Prova con dati di esempio</button>
      <p class="small" style="text-align:center">Gli esempi sono segnati e si eliminano con un tocco.</p></div>`;
  }
  function bindWelcome(el) {
    $('#startEmpty', el).onclick = async () => { await setKV('onboarded', true); render(); };
    $('#startDemo', el).onclick = async () => { await setKV('onboarded', true); await loadDemo(); };
  }

  /* ---------- Dati di esempio ---------- */
  async function loadDemo() {
    const d = Demo.build(TODAY, S.cats, uid);
    const touched = [];
    const cats = [];
    for (const [key, cents] of Object.entries(d.budgets)) {
      const c = S.cats.find((x) => x.key === key && x.kind === 'out');
      if (c && !c.budget) { cats.push({ ...c, budget: cents }); touched.push(c.id); }
    }
    if (cats.length) await save('cats', cats);
    await setKV('demoBudgets', touched);
    await save('tx', d.tx);
    await save('recs', d.recs);
    await save('goals', d.goals);
    await runRecurring();
    ym = M.monthOf(TODAY);
    render();
    toast('Dati di esempio caricati');
  }
  async function removeDemo() {
    const ok = await confirmSheet('Eliminare gli esempi?', 'Tolgo tutti i movimenti, le ricorrenti e gli obiettivi segnati «Esempio» e i budget che avevano impostato. I tuoi dati restano.', 'Elimina esempi', true);
    if (!ok) return;
    const demoRecIds = new Set(S.recs.filter((r) => r.demo).map((r) => r.id));
    await remove('tx', S.tx.filter((t) => t.demo || (t.recKey && demoRecIds.has(t.recKey.split('@')[0]))).map((t) => t.id));
    await remove('recs', [...demoRecIds]);
    await remove('goals', S.goals.filter((g) => g.demo).map((g) => g.id));
    const cats = (S.kv.demoBudgets || []).map(catById).filter(Boolean).map((c) => ({ ...c, budget: 0 }));
    if (cats.length) await save('cats', cats);
    await setKV('demoBudgets', []);
    render();
    toast('Esempi eliminati');
  }

  /* ---------- Aggiunta / modifica movimento ---------- */
  function centsToInput(c) {
    if (!c) return '';
    const s = M.plain(c);
    return s.endsWith(',00') ? s.slice(0, -3) : s;
  }

  function openTxSheet(tx, preset = {}) {
    const editing = !!tx;
    const st = {
      kind: tx ? tx.kind : preset.kind || 'out',
      str: centsToInput(tx ? tx.cents : preset.cents),
      catId: tx ? tx.catId : preset.catId || null,
      date: tx ? tx.date : preset.date || (ym === M.monthOf(TODAY) ? TODAY : ym + '-01'),
      note: tx ? tx.note || '' : preset.note || '',
    };
    if (!st.catId || !catById(st.catId)) st.catId = (S.kv.lastCat || {})[st.kind] || null;
    if (st.catId && (!catById(st.catId) || catById(st.catId).kind !== st.kind)) st.catId = null;

    const yest = (() => { const d = new Date(TODAY + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() - 1); return d.toISOString().slice(0, 10); })();
    const title = editing ? 'Modifica movimento' : preset.recKey ? 'Registra ricorrente' : 'Nuovo movimento';
    openSheet({
      title,
      cls: 'quick',
      head: `<div class="seg-ctl kind" id="kindCtl" aria-label="${esc(title)}"><button data-v="out">Uscita</button><button data-v="in">Entrata</button></div>`,
      body: `<div class="amount-display num" id="amtDisp"></div>
        <div class="cat-grid" id="catGrid"></div>
        <div class="date-chips"><button class="chip" data-d="${TODAY}">Oggi</button><button class="chip" data-d="${yest}">Ieri</button><input type="date" id="dateIn" aria-label="Data" max="2100-12-31"></div>
        <input class="input" id="noteIn" maxlength="80" placeholder="Nota (facoltativa)" autocomplete="off" enterkeyhint="done">
        ${tx && tx.desc ? `<div class="small muted">Dall'estratto conto: ${esc(tx.desc)}</div>` : ''}
        <div class="keypad" id="keypad">${['1', '2', '3', '4', '5', '6', '7', '8', '9', ',', '0', '⌫'].map((k) => `<button class="key" data-k="${k}" aria-label="${k === '⌫' ? 'Cancella' : k}">${k}</button>`).join('')}</div>`,
      foot: `<button class="btn primary block" id="saveTx">Salva</button>${editing ? '<button class="btn danger block" id="delTx">Elimina movimento</button>' : ''}`,
    });
    const disp = $('#amtDisp', sheet), grid = $('#catGrid', sheet), dateIn = $('#dateIn', sheet), noteIn = $('#noteIn', sheet), saveBtn = $('#saveTx', sheet);
    dateIn.value = st.date;
    noteIn.value = st.note;

    function cents() { return st.str ? M.parseCents(st.str, ',') || 0 : 0; }
    function paint() {
      $$('#kindCtl button', sheet).forEach((b) => b.classList.toggle('on', b.dataset.v === st.kind));
      const [i, d] = st.str.split(',');
      const intTxt = (i || '0').replace(/\B(?=(\d{3})+(?!\d))/g, '.');
      disp.className = 'amount-display num' + (st.kind === 'in' ? ' in' : '');
      disp.innerHTML = `<span>${st.kind === 'in' ? '+' : ''}${esc(intTxt)}${d !== undefined ? ',' + esc(d) : ''}</span><span class="caret"></span><span class="cur">€</span>`;
      grid.innerHTML = catsOf(st.kind).map((c) => `<button class="cat-btn ${c.id === st.catId ? 'on' : ''}" data-c="${c.id}">${badge(c)}<span>${esc(c.name)}</span></button>`).join('');
      $$('.date-chips .chip', sheet).forEach((b) => b.classList.toggle('on', b.dataset.d === st.date));
      const c = cents();
      saveBtn.disabled = !(c > 0 && st.date);
      saveBtn.classList.toggle('need-cat', c > 0 && !st.catId);
      grid.classList.remove('nudge');
      saveBtn.textContent = c > 0 ? `Salva ${fmt(c)}` : 'Scrivi l\'importo';
      if (c > 0 && !st.catId) saveBtn.textContent = 'Ora tocca una categoria qui sopra';
    }
    $('#kindCtl', sheet).onclick = (e) => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.v !== st.kind) { st.kind = b.dataset.v; st.catId = (S.kv.lastCat || {})[st.kind] || null; if (st.catId && !catById(st.catId)) st.catId = null; }
      paint();
    };
    grid.onclick = (e) => { const b = e.target.closest('[data-c]'); if (b) { st.catId = b.dataset.c; paint(); } };
    $('#keypad', sheet).onclick = (e) => {
      const b = e.target.closest('[data-k]'); if (!b) return;
      const k = b.dataset.k;
      if (k === '⌫') st.str = st.str.slice(0, -1);
      else if (k === ',') { if (!st.str.includes(',')) st.str = (st.str || '0') + ','; }
      else {
        const [i, d] = st.str.split(',');
        if (d !== undefined) { if (d.length < 2) st.str += k; }
        else if ((i || '').length < 7) st.str = i === '0' ? k : st.str + k;
      }
      if (navigator.vibrate) navigator.vibrate(6);
      paint();
    };
    $$('.date-chips .chip', sheet).forEach((b) => b.onclick = () => { st.date = b.dataset.d; dateIn.value = st.date; paint(); });
    dateIn.onchange = () => { if (dateIn.value) { st.date = dateIn.value; paint(); } };
    noteIn.oninput = () => { st.note = noteIn.value; };
    noteIn.onkeydown = (e) => { if (e.key === 'Enter') noteIn.blur(); };

    saveBtn.onclick = async () => {
      const c = cents();
      if (!(c > 0)) return;
      if (!st.catId) {
        // Manca solo la categoria: la evidenzio invece di non fare nulla
        grid.classList.remove('nudge'); void grid.offsetWidth; grid.classList.add('nudge');
        grid.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        if (navigator.vibrate) navigator.vibrate([20, 40, 20]);
        return;
      }
      const cat = catById(st.catId);
      const spentBefore = (C.byCategory(S.tx.filter((t) => !tx || t.id !== tx.id), M.monthOf(st.date), 'out').get(st.catId) || 0);
      const item = {
        ...(tx || { id: uid(), src: preset.src || 'manual', createdAt: Date.now() }),
        kind: st.kind, cents: c, catId: st.catId, date: st.date, note: st.note.trim(),
      };
      if (!tx && preset.recKey) item.recKey = preset.recKey;
      if (!tx && preset.demo) item.demo = true;
      if (tx && tx.src === 'import' && tx.catId !== st.catId && tx.desc) learn(tx.desc, st.kind, st.catId);
      await save('tx', item);
      await setKV('lastCat', { ...(S.kv.lastCat || {}), [st.kind]: st.catId });
      closeSheet();
      ui.pulse = st.kind === 'in' ? 'in' : 'out';
      render();
      // Avviso budget all'80% e al 100%
      const cr = st.kind === 'out' ? C.crossed(spentBefore, spentBefore + c, cat.budget) : null;
      if (cr === 100) toast(`${cat.name}: budget superato (${fmt(spentBefore + c)} su ${fmt(cat.budget)})`, null, 5200);
      else if (cr === 80) toast(`Attenzione, ${cat.name}: hai usato l'80% del budget`, null, 5200);
      else toast(editing ? 'Movimento aggiornato' : `${st.kind === 'in' ? 'Entrata' : 'Spesa'} di ${fmt(c)} salvata`, editing ? null : { label: 'Annulla', fn: async () => { await remove('tx', item.id); render(); } });
    };
    if (editing) {
      $('#delTx', sheet).onclick = async () => {
        const copy = { ...tx };
        await remove('tx', tx.id);
        closeSheet();
        render();
        toast('Movimento eliminato', { label: 'Annulla', fn: async () => { await save('tx', copy); render(); } });
      };
    }
    paint();
  }

  async function learn(desc, kind, catId) {
    const map = { ...(S.kv.learn || {}) };
    map[kind + '|' + I.normDesc(desc)] = catId;
    await setKV('learn', map);
  }

  const byDateDesc = (a, b) => (a.date === b.date ? (b.createdAt || 0) - (a.createdAt || 0) : a.date < b.date ? 1 : -1);

  /* ---------- MOVIMENTI ---------- */
  function renderMov() {
    const el = $('#view-mov');
    const head = `<div class="seg-ctl" id="movMode"><button data-v="list" class="${ui.movMode === 'list' ? 'on' : ''}">Elenco</button><button data-v="charts" class="${ui.movMode === 'charts' ? 'on' : ''}">Grafici</button></div>`;
    if (ui.movMode === 'charts') { el.innerHTML = head + chartsHTML(); bindCharts(el); }
    else { el.innerHTML = head + listHTML(); bindList(el); }
    $('#movMode', el).onclick = (e) => { const b = e.target.closest('button'); if (b) { ui.movMode = b.dataset.v; renderMov(); } };
  }

  function listHTML() {
    const q = ui.query.trim().toLowerCase();
    let txs = q ? S.tx.slice() : C.inMonth(S.tx, ym);
    if (ui.movKind !== 'all') txs = txs.filter((t) => t.kind === ui.movKind);
    if (ui.movCat) txs = txs.filter((t) => t.catId === ui.movCat);
    if (q) {
      txs = txs.filter((t) => {
        const c = catById(t.catId);
        return [t.note, t.desc, c && c.name, M.plain(t.cents)].some((s) => s && String(s).toLowerCase().includes(q));
      });
    }
    txs.sort(byDateDesc);
    const usedCats = new Set(C.inMonth(S.tx, ym).map((t) => t.catId));
    const chips = [['all', 'Tutti'], ['out', 'Uscite'], ['in', 'Entrate']].map(([v, l]) => `<button class="chip ${ui.movKind === v && !ui.movCat ? 'on' : ''}" data-kind="${v}">${l}</button>`).join('')
      + S.cats.filter((c) => usedCats.has(c.id) || c.id === ui.movCat).map((c) => `<button class="chip ${ui.movCat === c.id ? 'on' : ''}" data-cat="${c.id}"><span class="dot" style="background:${color(c)}"></span>${esc(c.name)}</button>`).join('');

    let body;
    if (!txs.length) {
      body = `<div class="card empty"><div class="big">${ico(q ? 'search' : 'coins', 32)}</div>${q ? 'Nessun movimento trovato.' : 'Nessun movimento in questo mese.'}</div>`;
    } else {
      const groups = [];
      for (const t of txs) {
        const g = groups[groups.length - 1];
        if (g && g.date === t.date) g.items.push(t); else groups.push({ date: t.date, items: [t] });
      }
      body = `<div class="card flush">${groups.map((g) => {
        const net = g.items.reduce((a, t) => a + (t.kind === 'in' ? t.cents : -t.cents), 0);
        return `<div class="day-head"><span>${esc(M.dayLabel(g.date, TODAY))}${q ? ' ' + g.date.slice(0, 4) : ''}</span><span class="num">${esc(fmt(net, { sign: true }))}</span></div>${g.items.map(txRow).join('')}`;
      }).join('')}</div>`;
    }
    const tot = txs.reduce((a, t) => a + (t.kind === 'in' ? t.cents : -t.cents), 0);
    return `<div class="search"><input class="input" id="q" type="search" placeholder="Cerca in tutti i mesi" value="${esc(ui.query)}" autocomplete="off" enterkeyhint="search"></div>
      <div class="chips">${chips}</div>
      <div class="small muted" style="margin:0 4px -6px">${txs.length} ${txs.length === 1 ? 'movimento' : 'movimenti'} · totale <b class="num" style="color:var(--text)">${esc(fmt(tot, { sign: true }))}</b></div>${body}`;
  }
  function bindList(el) {
    bindTxRows(el);
    const q = $('#q', el);
    q.oninput = () => {
      ui.query = q.value;
      const pos = q.selectionStart;
      renderMov();
      const n = $('#q', el); n.focus(); n.setSelectionRange(pos, pos);
    };
    $$('[data-kind]', el).forEach((b) => b.onclick = () => { ui.movKind = b.dataset.kind; ui.movCat = null; renderMov(); });
    $$('[data-cat]', el).forEach((b) => b.onclick = () => { ui.movCat = ui.movCat === b.dataset.cat ? null : b.dataset.cat; renderMov(); });
  }

  function chartsHTML() {
    const map = C.byCategory(S.tx, ym, 'out');
    let items = [...map.entries()].map(([id, cents]) => ({ id, cents, cat: catById(id) })).sort((a, b) => b.cents - a.cents);
    const total = items.reduce((a, x) => a + x.cents, 0);
    if (!total) return `<div class="card empty"><div class="big">${ico('chart', 32)}</div>Nessuna spesa a ${esc(M.monthLabel(ym).toLowerCase())}: il grafico apparirà con le prime uscite.</div>` + compareHTML();
    // Più di 8 categorie: le più piccole finiscono in «Altre» (grigio), mai colori inventati.
    if (items.length > 8) {
      const rest = items.slice(7);
      items = items.slice(0, 7).concat([{ id: '__altre', cents: rest.reduce((a, x) => a + x.cents, 0), cat: { name: 'Altre categorie', emoji: '…', color: 0 } }]);
    }
    const f = items.find((x) => x.id === ui.focus);
    const center = f ? `<div class="k">${esc(f.cat ? f.cat.name : '')}</div><div class="v num">${esc(fmt(f.cents))}</div><div class="p">${M.pct(f.cents, total)}% delle uscite</div>`
      : `<div class="k">Uscite</div><div class="v num">${esc(fmt(total))}</div><div class="p">${esc(M.monthLabel(ym, true))}</div>`;
    const svg = Charts.donut(items.map((x) => ({ id: x.id, cents: x.cents, color: color(x.cat) })), { label: 'Spese per categoria di ' + M.monthLabel(ym) });
    return lineHTML() + `<div class="section-title"><h2>Per categoria</h2></div><div class="card chart-card"><div class="donut-box">${svg}<div class="donut-center">${center}</div></div>
      <div class="legend list">${items.map((x) => `<button class="row ${x.id === ui.focus ? 'on' : ''}" data-focus="${x.id}"><span class="dot" style="background:${color(x.cat)};width:12px;height:12px"></span>
        <span class="lg-ico">${window.CatIcons.svg(x.cat ? x.cat.emoji : '', 18)}</span><div class="main"><div class="title" style="font-weight:600">${esc(x.cat ? x.cat.name : 'Senza categoria')}</div></div>
        <span class="pct num">${M.pct(x.cents, total)}%</span><span class="amt num" style="min-width:92px;text-align:right">${esc(fmt(x.cents))}</span></button>`).join('')}</div></div>` + compareHTML();
  }

  // Spesa cumulata del mese (linea neon) contro il mese precedente (tratteggiata)
  function lineHTML() {
    const isNow = ym === M.monthOf(TODAY);
    const [y, m] = ym.split('-').map(Number);
    const days = M.daysInMonth(y, m);
    const prevYm = M.monthAdd(ym, -1);
    const cur = C.dailyCumulative(S.tx, ym, 'out', isNow ? Number(TODAY.slice(8, 10)) : undefined);
    const prevFull = C.dailyCumulative(S.tx, prevYm, 'out');
    const prev = prevFull.slice(0, days).concat(new Array(Math.max(0, days - prevFull.length)).fill(prevFull[prevFull.length - 1] || 0)).slice(0, days);
    const tot = cur[cur.length - 1] || 0, totPrevSame = prev[cur.length - 1] || 0;
    const svg = Charts.line(cur, prev, { days, label: `Spesa cumulata di ${M.monthLabel(ym)}: ${fmt(tot)}; ${M.monthLabel(prevYm)} allo stesso giorno: ${fmt(totPrevSame)}` });
    return `<div class="card line-card"><div class="lc-head"><div><div class="small muted">Spese di ${esc(M.monthLabel(ym).toLowerCase())}${isNow ? ' finora' : ''}</div>
      <div class="lc-v num">−${esc(fmt(tot).replace('−', ''))}</div></div>
      <div class="lc-legend"><span><i class="k-cur"></i>${esc(M.monthLabel(ym, true))}</span><span><i class="k-prev"></i>${esc(M.monthLabel(prevYm, true))}</span></div></div>
      ${svg}</div>`;
  }

  function compareHTML() {
    const isNow = ym === M.monthOf(TODAY);
    const dayLimit = isNow && ui.cmpSame ? Number(TODAY.slice(8, 10)) : null;
    const cmp = C.compare(S, ym, dayLimit);
    if (!cmp.rows.length) return '';
    const max = Math.max(1, ...cmp.rows.map((r) => Math.max(r.cur, r.prev)));
    const curL = M.monthLabel(ym, true), prevL = M.monthLabel(cmp.prevYm, true);
    const diffTxt = (r) => {
      if (r.diff === 0) return '= uguale';
      if (!r.prev) return 'nuova';
      return (r.diff > 0 ? '▲ +' : '▼ ') + r.pct + '%';
    };
    return `<div class="section-title"><h2>Rispetto a ${esc(M.monthLabel(cmp.prevYm).toLowerCase())}</h2></div>
      <div class="card">
        ${isNow ? `<div class="seg-ctl" id="cmpMode" style="margin-bottom:12px"><button data-v="same" class="${ui.cmpSame ? 'on' : ''}">Dal 1 al ${Number(TODAY.slice(8, 10))}</button><button data-v="full" class="${!ui.cmpSame ? 'on' : ''}">Mese intero</button></div>` : ''}
        <div class="cmp-total"><div><div class="small muted">Uscite ${esc(curL)}${dayLimit ? ' (fino al ' + dayLimit + ')' : ''}</div><b class="num">${esc(fmt(cmp.totCur))}</b></div>
          <div style="text-align:right"><div class="small muted">${esc(prevL)}: ${esc(fmt(cmp.totPrev))}</div><b class="num" style="font-size:15px">${cmp.diff === 0 ? 'Uguale' : (cmp.diff > 0 ? '▲ +' : '▼ −') + esc(fmt(Math.abs(cmp.diff)))}${cmp.pct != null && cmp.diff ? ` (${cmp.pct > 0 ? '+' : ''}${cmp.pct}%)` : ''}</b></div></div>
        <div class="cmp-legend" style="margin-top:10px"><span><i class="k-cur"></i>${esc(curL)}</span><span><i style="background:var(--prev)"></i>${esc(prevL)}</span></div>
        ${cmp.rows.map((r) => {
          const c = catById(r.catId);
          return `<div class="cmp-row"><div class="cmp-head"><span class="lg-ico">${window.CatIcons.svg(c ? c.emoji : '', 18)}</span><span class="name">${esc(c ? c.name : 'Senza categoria')}</span><span class="diff">${diffTxt(r)}</span></div>
            <div class="cmp-bars"><div class="b cur" style="width:${(r.cur / max) * 100}%"></div><span class="v cur num">${esc(fmt(r.cur))}</span>
            <div class="b prev" style="width:${(r.prev / max) * 100}%"></div><span class="v num">${esc(fmt(r.prev))}</span></div></div>`;
        }).join('')}
        ${dayLimit ? `<p class="small muted" style="margin:10px 0 0">Il mese non è finito: confronto gli stessi giorni dei due mesi, così è alla pari.</p>` : ''}
      </div>`;
  }
  function bindCharts(el) {
    $$('[data-focus]', el).forEach((b) => b.onclick = () => { ui.focus = ui.focus === b.dataset.focus ? null : b.dataset.focus; renderMov(); });
    $$('.donut .seg', el).forEach((s) => s.addEventListener('click', () => { ui.focus = ui.focus === s.dataset.id ? null : s.dataset.id; renderMov(); }));
    if (ui.focus) {
      const d = $('.donut', el);
      if (d) { d.classList.add('focus'); $$('.seg', d).forEach((s) => s.classList.toggle('on', s.dataset.id === ui.focus)); }
    }
    const cm = $('#cmpMode', el);
    if (cm) cm.onclick = (e) => { const b = e.target.closest('button'); if (b) { ui.cmpSame = b.dataset.v === 'same'; renderMov(); } };
  }

  /* ---------- OBIETTIVI ---------- */
  function ring(pct, done) {
    const r = 23, c = 2 * Math.PI * r;
    return `<div class="ring"><svg viewBox="0 0 54 54" width="54" height="54"><circle cx="27" cy="27" r="${r}" fill="none" style="stroke:var(--track)" stroke-width="6"/>
      <circle class="g-fill ${done ? 'done' : ''}" cx="27" cy="27" r="${r}" fill="none" stroke-width="6" stroke-linecap="round" stroke-dasharray="${(c * pct) / 100} ${c}"/></svg><span class="lbl num">${pct}%</span></div>`;
  }
  function renderGoals() {
    const el = $('#view-goals');
    const goals = S.goals.slice().sort((a, b) => (a.deadline < b.deadline ? -1 : 1));
    const stats = goals.map((g) => ({ g, st: C.goalStatus(g, TODAY) }));
    const leftMonth = stats.reduce((a, x) => a + x.st.leftThisMonth, 0);
    const quotaMonth = stats.reduce((a, x) => a + x.st.quota, 0);
    const parts = [];
    if (goals.length) {
      parts.push(`<div class="hero"><div class="hero-label">Da mettere da parte a ${esc(M.MONTHS[Number(TODAY.slice(5, 7)) - 1])}</div>
        <div class="hero-amount num">${bigAmount(leftMonth)}</div>
        <div class="hero-sub">${leftMonth === 0 ? 'Quote del mese completate' : leftMonth === quotaMonth ? `Somma delle quote mensili di ${goals.length} ${goals.length === 1 ? 'obiettivo' : 'obiettivi'}` : `Già versati ${esc(fmt(quotaMonth - leftMonth))} su ${esc(fmt(quotaMonth))} di quote del mese`}</div></div>`);
    }
    for (const { g, st } of stats) {
      const tag = st.done ? '<span class="tag ok">Raggiunto</span>' : st.expired ? '<span class="tag danger">Scaduto</span>' : '';
      parts.push(`<div class="card goal"><div class="goal-top">${ring(st.pct, st.done)}<div class="main"><div class="goal-name"><span class="g-ico">${window.CatIcons.svg(g.emoji || '🎯', 18)}</span>${esc(g.name)} ${g.demo ? '<span class="tag demo">Esempio</span>' : ''}${tag}</div>
        <div class="goal-dl">${esc(fmt(st.saved))} di ${esc(fmt(g.target))} · entro ${esc(M.shortDate(g.deadline))}</div></div>
        <button class="icon-btn" data-gedit="${g.id}" aria-label="Modifica obiettivo" style="color:var(--muted)">${ico('pencil', 22)}</button></div>
        ${st.done ? '' : `<div class="goal-nums"><div class="hl"><div class="k">Quota mensile</div><div class="v num">${esc(fmt(st.quota))}</div></div>
          <div><div class="k">${st.expired ? 'Mancano' : 'Ancora a ' + esc(M.MONTHS[Number(TODAY.slice(5, 7)) - 1])}</div><div class="v num">${esc(fmt(st.expired ? st.missing : st.leftThisMonth))}</div></div></div>
          <div class="small muted">${st.expired ? 'La scadenza è passata: aggiornala o versa quello che manca.' : `Mancano ${esc(fmt(st.missing))} in ${st.monthsLeft} ${st.monthsLeft === 1 ? 'mese' : 'mesi'} (questo compreso).`}</div>`}
        <div class="btn-row"><button class="btn dark" data-gdep="${g.id}">+ Versa</button><button class="btn" data-ghist="${g.id}">Movimenti</button></div></div>`);
    }
    if (!goals.length) parts.push(`<div class="card empty"><div class="big">${ico('target', 32)}</div><b style="color:var(--text)">Nessun obiettivo</b><br>Vacanza, fondo emergenze, auto nuova: dimmi quanto e per quando, ti calcolo la quota da mettere da parte ogni mese.</div>`);
    parts.push(`<button class="btn primary block" id="newGoal">+ Nuovo obiettivo</button>`);
    el.innerHTML = parts.join('');
    $('#newGoal', el).onclick = () => openGoalSheet();
    $$('[data-gedit]', el).forEach((b) => b.onclick = () => openGoalSheet(S.goals.find((g) => g.id === b.dataset.gedit)));
    $$('[data-gdep]', el).forEach((b) => b.onclick = () => openDepositSheet(S.goals.find((g) => g.id === b.dataset.gdep)));
    $$('[data-ghist]', el).forEach((b) => b.onclick = () => openGoalHistory(S.goals.find((g) => g.id === b.dataset.ghist)));
  }

  function emojiPicker(current) {
    return `<div class="emoji-pick">${EMOJI.map((e) => `<button type="button" data-e="${e}" class="${e === current ? 'on' : ''}" aria-label="Icona" aria-pressed="${e === current}">${window.CatIcons.svg(e, 22)}</button>`).join('')}</div>`;
  }
  function bindEmoji(root, onPick) {
    $('.emoji-pick', root).onclick = (e) => {
      const b = e.target.closest('[data-e]'); if (!b) return;
      $$('.emoji-pick button', root).forEach((x) => x.classList.toggle('on', x === b));
      onPick(b.dataset.e);
    };
  }
  const moneyInput = (id, val, ph = '0,00') => `<input class="input num" id="${id}" inputmode="decimal" autocomplete="off" placeholder="${ph}" value="${esc(val ? centsToInput(val) : '')}">`;
  const readMoney = (el) => { const v = M.parseCents(el.value); return v == null ? null : v; };

  function openGoalSheet(goal) {
    const g = goal || { id: uid(), name: '', emoji: '🎯', target: 0, deadline: M.monthAdd(M.monthOf(TODAY), 11) + '-28', deposits: [] };
    let emoji = g.emoji || '🎯';
    openSheet({
      title: goal ? 'Modifica obiettivo' : 'Nuovo obiettivo',
      body: `<div class="field"><label for="gName">Nome</label><input class="input" id="gName" maxlength="40" placeholder="Es. Vacanza estiva" value="${esc(g.name)}"></div>
        <div class="field"><span class="lbl">Icona</span>${emojiPicker(emoji)}</div>
        <div class="two"><div class="field"><label for="gTarget">Importo (€)</label>${moneyInput('gTarget', g.target, '1.500')}</div>
        <div class="field"><label for="gDl">Scadenza</label><input class="input" type="date" id="gDl" value="${g.deadline}"></div></div>
        ${goal ? '' : `<div class="field"><label for="gStart">Hai già messo da parte (€)</label>${moneyInput('gStart', 0, '0')}<span class="hint">Facoltativo: conta come primo versamento.</span></div>`}
        <div class="card" id="gPreview" style="padding:12px 14px"></div>`,
      foot: `<button class="btn primary block" id="gSave">Salva obiettivo</button>${goal ? '<button class="btn danger block" id="gDel">Elimina obiettivo</button>' : ''}`,
    });
    bindEmoji(sheet, (e) => { emoji = e; });
    const prev = () => {
      const target = readMoney($('#gTarget', sheet)) || 0;
      const start = goal ? 0 : readMoney($('#gStart', sheet)) || 0;
      const dl = $('#gDl', sheet).value;
      if (!(target > 0) || !dl) { $('#gPreview', sheet).innerHTML = '<span class="small muted">Inserisci importo e scadenza per vedere la quota mensile.</span>'; return; }
      const fake = { ...g, target, deadline: dl, deposits: goal ? g.deposits : start ? [{ date: TODAY, cents: start, initial: true }] : [] };
      const st = C.goalStatus(fake, TODAY);
      $('#gPreview', sheet).innerHTML = st.done ? '<b>Hai già raggiunto questo importo</b>'
        : `<div class="small muted">Quota mensile necessaria</div><div style="font-size:24px;font-weight:800" class="num">${esc(fmt(st.quota))}</div><div class="small muted">${esc(fmt(st.missing))} da mettere da parte in ${st.monthsLeft} ${st.monthsLeft === 1 ? 'mese' : 'mesi'}${st.expired ? ' · la scadenza è già passata' : ''}</div>`;
    };
    $$('#gTarget, #gDl, #gStart', sheet).forEach((i) => i.addEventListener('input', prev));
    prev();
    $('#gSave', sheet).onclick = async () => {
      const name = $('#gName', sheet).value.trim();
      const target = readMoney($('#gTarget', sheet));
      const dl = $('#gDl', sheet).value;
      if (!name || !(target > 0) || !dl) { toast('Servono nome, importo e scadenza'); return; }
      const item = { ...g, name, emoji, target, deadline: dl };
      if (!goal) {
        const start = readMoney($('#gStart', sheet)) || 0;
        item.deposits = start > 0 ? [{ id: uid(), date: TODAY, cents: start, note: 'Già messo da parte', initial: true }] : [];
        item.createdAt = Date.now();
      }
      await save('goals', item);
      closeSheet(); render();
      toast(goal ? 'Obiettivo aggiornato' : 'Obiettivo creato');
    };
    if (goal) $('#gDel', sheet).onclick = async () => {
      if (!(await confirmSheet('Eliminare l\'obiettivo?', `«${esc(goal.name)}» e i suoi versamenti verranno eliminati.`, 'Elimina', true))) return;
      await remove('goals', goal.id); render(); toast('Obiettivo eliminato');
    };
  }

  function openDepositSheet(goal) {
    let mode = 'in';
    const st = C.goalStatus(goal, TODAY);
    openSheet({
      title: goal.emoji + ' ' + goal.name,
      body: `<div class="seg-ctl" id="dMode"><button data-v="in" class="on">Versa</button><button data-v="out">Preleva</button></div>
        <div class="field"><label for="dAmt">Importo (€)</label>${moneyInput('dAmt', st.leftThisMonth > 0 ? st.leftThisMonth : 0)}
        <span class="hint">${st.leftThisMonth > 0 ? 'Proposto: quello che manca alla quota di questo mese.' : 'La quota di questo mese è già coperta.'}</span></div>
        <div class="field"><label for="dDate">Data</label><input class="input" type="date" id="dDate" value="${TODAY}"></div>
        <p class="small muted" style="margin:0">Il versamento non è una spesa: lo tolgo da «Puoi ancora spendere» perché sono soldi messi da parte.</p>`,
      foot: `<button class="btn primary block" id="dSave">Conferma</button>`,
    });
    $('#dMode', sheet).onclick = (e) => { const b = e.target.closest('button'); if (!b) return; mode = b.dataset.v; $$('#dMode button', sheet).forEach((x) => x.classList.toggle('on', x === b)); };
    $('#dSave', sheet).onclick = async () => {
      const c = readMoney($('#dAmt', sheet));
      const date = $('#dDate', sheet).value || TODAY;
      if (!(c > 0)) { toast('Scrivi un importo'); return; }
      const dep = { id: uid(), date, cents: mode === 'in' ? c : -c };
      await save('goals', { ...goal, deposits: [...(goal.deposits || []), dep] });
      closeSheet(); render();
      const ns = C.goalStatus(S.goals.find((g) => g.id === goal.id), TODAY);
      toast(ns.done ? `Obiettivo «${goal.name}» raggiunto!` : `${mode === 'in' ? 'Versati' : 'Prelevati'} ${fmt(c)}`);
    };
  }

  function openGoalHistory(goal) {
    const deps = (goal.deposits || []).slice().sort((a, b) => (a.date < b.date ? 1 : -1));
    openSheet({
      title: 'Versamenti · ' + goal.name,
      body: deps.length ? `<div class="card flush list">${deps.map((d) => `<div class="row"><div class="main"><div class="title">${d.cents > 0 ? 'Versamento' : 'Prelievo'}</div><div class="sub">${esc(M.shortDate(d.date))}${d.note ? ' · ' + esc(d.note) : ''}</div></div>
        <div class="amt num ${d.cents > 0 ? 'in' : ''}">${esc(fmt(d.cents, { sign: true }))}</div><button class="icon-btn" data-ddel="${d.id}" aria-label="Elimina" style="color:var(--muted)">${ico('close', 20)}</button></div>`).join('')}</div>`
        : '<div class="empty">Ancora nessun versamento.</div>',
    });
    $$('[data-ddel]', sheet).forEach((b) => b.onclick = async () => {
      const g = S.goals.find((x) => x.id === goal.id);
      await save('goals', { ...g, deposits: g.deposits.filter((d) => d.id !== b.dataset.ddel) });
      render(); openGoalHistory(S.goals.find((x) => x.id === goal.id));
    });
  }

  /* ---------- ALTRO ---------- */
  function renderMore() {
    const el = $('#view-more');
    const n = S.tx.length;
    const row = (id, icon, title, sub) => `<button class="row" id="${id}"><span class="ico">${icon}</span><div class="main"><div class="title">${title}</div>${sub ? `<div class="sub">${sub}</div>` : ''}</div><span class="chev">${ico('chev', 20)}</span></button>`;
    el.innerHTML = `
      <div class="section-title"><h2>Gestione</h2></div>
      <div class="card flush list settings">
        ${row('mCats', ico('tag'), 'Categorie e budget', `${S.cats.length} categorie · avviso all'80% e al 100%`)}
        ${row('mRecs', ico('repeat'), 'Spese ricorrenti', `${S.recs.length ? S.recs.length + ' attive · ' : ''}affitto, bollette, abbonamenti`)}
      </div>
      <div class="section-title"><h2>Dati</h2></div>
      <div class="card flush list settings">
        ${row('mImport', ico('download'), 'Importa estratto conto', 'CSV o Excel, con anteprima e controllo doppioni')}
        ${row('mExport', ico('upload'), 'Esporta movimenti (CSV)', 'Si apre con Excel, Numbers, Fogli Google')}
        ${row('mBackup', ico('save'), 'Backup completo', S.kv.lastBackup ? 'Ultimo: ' + new Date(S.kv.lastBackup).toLocaleDateString('it-IT') : 'Mai fatto')}
        ${row('mRestore', ico('restore'), 'Ripristina da backup', 'Sostituisce i dati di questo telefono')}
        ${hasDemo() ? row('mDemoOff', ico('flask'), 'Elimina dati di esempio', 'Le tue voci restano') : row('mDemoOn', ico('flask'), 'Carica dati di esempio', 'Segnati «Esempio», eliminabili con un tocco')}
      </div>
      <div class="section-title"><h2>App</h2></div>
      <div class="card flush list settings">
        ${row('mPrivacy', ico('lock'), 'Dove sono i miei dati', 'Solo su questo telefono')}
        ${row('mWipe', ico('trash'), 'Cancella tutti i dati', n + ' movimenti salvati')}
      </div>
      <div class="foot-note">I miei soldi ${VERSION}${DB.volatile ? ' · Attenzione: memoria temporanea: i dati non verranno salvati' : ''}</div>`;
    const on = (id, fn) => { const b = $('#' + id, el); if (b) b.onclick = fn; };
    on('mCats', openCatsSheet);
    on('mRecs', openRecsSheet);
    on('mImport', () => openImportIntro());
    on('mExport', exportCSV);
    on('mBackup', doBackup);
    on('mRestore', () => $('#fileRestore').click());
    on('mDemoOn', async () => { await loadDemo(); setView('home'); });
    on('mDemoOff', removeDemo);
    on('mPrivacy', openPrivacy);
    on('mWipe', wipeAll);
  }

  /* Categorie */
  function openCatsSheet() {
    const sec = (kind, title) => `<div class="field"><span class="lbl">${title}</span><div class="card flush list">${catsOf(kind).map((c) => `<button class="row" data-cat="${c.id}">${badge(c)}<div class="main"><div class="title">${esc(c.name)}</div>
      <div class="sub">${kind === 'out' ? (c.budget ? 'Budget ' + esc(fmt(c.budget)) + ' al mese' : 'Nessun budget') : 'Entrata'}</div></div><span class="chev">${ico('chev', 20)}</span></button>`).join('')}</div></div>`;
    const total = S.cats.filter((c) => c.kind === 'out').reduce((a, c) => a + (c.budget || 0), 0);
    openSheet({
      title: 'Categorie e budget',
      tall: true,
      body: `${total ? `<div class="small muted">Budget totale: <b class="num" style="color:var(--text)">${esc(fmt(total))}</b> al mese. Ti avviso all'80% e al 100% di ogni categoria.</div>` : `<div class="small muted">Tocca una categoria per darle un budget mensile: ti avviso all'80% e al 100%.</div>`}
        ${sec('out', 'Uscite')}${sec('in', 'Entrate')}`,
      foot: `<div class="btn-row"><button class="btn" id="newOut">+ Categoria uscita</button><button class="btn" id="newIn">+ Entrata</button></div>`,
    });
    $$('[data-cat]', sheet).forEach((b) => b.onclick = () => openCatEdit(catById(b.dataset.cat)));
    $('#newOut', sheet).onclick = () => openCatEdit(null, 'out');
    $('#newIn', sheet).onclick = () => openCatEdit(null, 'in');
  }

  function openCatEdit(cat, kind) {
    const c = cat || { id: uid(), key: null, name: '', emoji: kind === 'in' ? '💰' : '📦', color: 1, kind, budget: 0, order: S.cats.length };
    let emoji = c.emoji, col = c.color;
    const protectedCat = c.key === 'altro' || c.key === 'entrate';
    openSheet({
      title: cat ? 'Modifica categoria' : 'Nuova categoria',
      body: `<div class="field"><label for="cName">Nome</label><input class="input" id="cName" maxlength="30" value="${esc(c.name)}" placeholder="Es. Animali"></div>
        ${c.kind === 'out' ? `<div class="field"><label for="cBudget">Budget mensile (€)</label>${moneyInput('cBudget', c.budget, 'Nessun budget')}<span class="hint">Lascia vuoto per non avere un limite. Avviso all'80% e al 100%.</span></div>` : ''}
        <div class="field"><span class="lbl">Colore</span><div class="color-pick">${[1, 2, 3, 4, 5, 6, 7, 8, 0].map((i) => `<button type="button" data-col="${i}" class="${i === col ? 'on' : ''}" style="--c:var(--s${i})" aria-label="Colore ${i || 'grigio'}"></button>`).join('')}</div></div>
        <div class="field"><span class="lbl">Icona</span>${emojiPicker(emoji)}</div>`,
      foot: `<button class="btn primary block" id="cSave">Salva</button>${cat && !protectedCat ? '<button class="btn danger block" id="cDel">Elimina categoria</button>' : ''}`,
      onClose: null,
    });
    bindEmoji(sheet, (e) => { emoji = e; });
    $('.color-pick', sheet).onclick = (e) => { const b = e.target.closest('[data-col]'); if (!b) return; col = Number(b.dataset.col); $$('.color-pick button', sheet).forEach((x) => x.classList.toggle('on', x === b)); };
    $('#cSave', sheet).onclick = async () => {
      const name = $('#cName', sheet).value.trim();
      if (!name) { toast('Dai un nome alla categoria'); return; }
      let budget = 0;
      if (c.kind === 'out') {
        const raw = $('#cBudget', sheet).value.trim();
        budget = raw ? readMoney($('#cBudget', sheet)) : 0;
        if (budget == null || budget < 0) { toast('Budget non valido'); return; }
      }
      await save('cats', { ...c, name, emoji, color: col, budget });
      render(); openCatsSheet();
      toast('Categoria salvata');
    };
    const del = $('#cDel', sheet);
    if (del) del.onclick = async () => {
      const used = S.tx.filter((t) => t.catId === c.id);
      const fallback = S.cats.find((x) => x.kind === c.kind && x.key === (c.kind === 'out' ? 'altro' : 'entrate')) || S.cats.find((x) => x.kind === c.kind && x.id !== c.id);
      const ok = await confirmSheet('Eliminare «' + esc(c.name) + '»?', used.length ? `${used.length} movimenti passeranno a «${esc(fallback.name)}».` : 'Non ci sono movimenti in questa categoria.', 'Elimina', true);
      if (!ok) { openCatEdit(c); return; }
      if (used.length) await save('tx', used.map((t) => ({ ...t, catId: fallback.id })));
      const recs = S.recs.filter((r) => r.catId === c.id);
      if (recs.length) await save('recs', recs.map((r) => ({ ...r, catId: fallback.id })));
      await remove('cats', c.id);
      render(); openCatsSheet();
      toast('Categoria eliminata');
    };
  }

  /* Ricorrenti */
  function openRecsSheet() {
    const recs = S.recs.slice().sort((a, b) => a.kind.localeCompare(b.kind) || b.cents - a.cents);
    const monthlyOut = recs.filter((r) => r.kind === 'out' && !r.paused).reduce((a, r) => a + C.recMonthly(r), 0);
    openSheet({
      title: 'Spese ricorrenti',
      tall: true,
      body: recs.length ? `<div class="small muted">In media <b class="num" style="color:var(--text)">${esc(fmt(monthlyOut))}</b> al mese di uscite fisse.</div>
        <div class="card flush list">${recs.map((r) => {
          const c = catById(r.catId);
          const f = (FREQ.find((x) => x[0] === r.every) || [0, 'Ogni ' + r.every + ' mesi'])[1];
          return `<button class="row" data-rec="${r.id}">${badge(c)}<div class="main"><div class="title">${esc(r.name)}</div><div class="sub">${esc(f)}, giorno ${r.day} · ${r.paused ? 'in pausa' : r.auto ? 'automatica' : 'da confermare'}${r.demo ? '<span class="tag demo">Esempio</span>' : ''}</div></div>
            <div class="amt num ${r.kind === 'in' ? 'in' : ''}">${r.kind === 'in' ? '+' : ''}${esc(fmt(r.cents))}</div></button>`;
        }).join('')}</div>`
        : `<div class="card empty"><div class="big">${ico('repeat', 32)}</div>Affitto, bollette, abbonamenti, stipendio: inseriscili una volta e li registro io alla scadenza.</div>`,
      foot: `<button class="btn primary block" id="newRec">+ Nuova ricorrente</button>`,
    });
    $$('[data-rec]', sheet).forEach((b) => b.onclick = () => openRecEdit(S.recs.find((r) => r.id === b.dataset.rec)));
    $('#newRec', sheet).onclick = () => openRecEdit();
  }

  function openRecEdit(rec) {
    const r = rec || { id: uid(), name: '', cents: 0, kind: 'out', catId: null, every: 1, day: Number(TODAY.slice(8, 10)), start: M.monthOf(TODAY), auto: true, skipped: [] };
    let kind = r.kind, auto = r.auto !== false, paused = !!r.paused;
    const catOpts = (k, sel) => catsOf(k).map((c) => `<option value="${c.id}" ${c.id === sel ? 'selected' : ''}>${esc(c.name)}</option>`).join('');
    openSheet({
      title: rec ? 'Modifica ricorrente' : 'Nuova ricorrente',
      tall: true,
      body: `<div class="seg-ctl kind" id="rKind"><button data-v="out" class="${kind === 'out' ? 'on' : ''}">Uscita</button><button data-v="in" class="${kind === 'in' ? 'on' : ''}">Entrata</button></div>
        <div class="field"><label for="rName">Nome</label><input class="input" id="rName" maxlength="40" value="${esc(r.name)}" placeholder="Es. Affitto, Netflix, Stipendio"></div>
        <div class="two"><div class="field"><label for="rAmt">Importo (€)</label>${moneyInput('rAmt', r.cents)}</div>
          <div class="field"><label for="rCat">Categoria</label><select class="select" id="rCat">${catOpts(kind, r.catId)}</select></div></div>
        <div class="two"><div class="field"><label for="rEvery">Frequenza</label><select class="select" id="rEvery">${FREQ.map(([v, l]) => `<option value="${v}" ${v === r.every ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
          <div class="field"><label for="rDay">Giorno del mese</label><select class="select" id="rDay">${Array.from({ length: 31 }, (_, i) => `<option ${i + 1 === r.day ? 'selected' : ''}>${i + 1}</option>`).join('')}</select></div></div>
        <div class="field"><label for="rStart">A partire da</label><input class="input" type="month" id="rStart" value="${r.start}"><span class="hint">Il giorno 31 nei mesi più corti diventa l'ultimo del mese.</span></div>
        <div class="card" style="padding:6px 14px">
          <div class="switch-row"><div><b>Registra in automatico</b><div class="small muted">Se spento, te la chiedo in Home il giorno della scadenza (utile per bollette che cambiano).</div></div><button class="switch" id="rAuto" role="switch" aria-checked="${auto}" aria-label="Registra in automatico"></button></div>
          ${rec ? `<div class="switch-row" style="border-top:1px solid var(--border);padding-top:8px;margin-top:4px"><div><b>In pausa</b><div class="small muted">Non la registro e non la conto finché non la riattivi.</div></div><button class="switch" id="rPause" role="switch" aria-checked="${paused}" aria-label="In pausa"></button></div>` : ''}
        </div>`,
      foot: `<button class="btn primary block" id="rSave">Salva</button>${rec ? '<button class="btn danger block" id="rDel">Elimina ricorrente</button>' : ''}`,
    });
    $('#rKind', sheet).onclick = (e) => { const b = e.target.closest('button'); if (!b) return; kind = b.dataset.v; $$('#rKind button', sheet).forEach((x) => x.classList.toggle('on', x === b)); $('#rCat', sheet).innerHTML = catOpts(kind, null); };
    $('#rAuto', sheet).onclick = (e) => { auto = !auto; e.currentTarget.setAttribute('aria-checked', auto); };
    const pb = $('#rPause', sheet);
    if (pb) pb.onclick = (e) => { paused = !paused; e.currentTarget.setAttribute('aria-checked', paused); };
    $('#rSave', sheet).onclick = async () => {
      const name = $('#rName', sheet).value.trim();
      const cents = readMoney($('#rAmt', sheet));
      const start = $('#rStart', sheet).value || M.monthOf(TODAY);
      if (!name || !(cents > 0)) { toast('Servono nome e importo'); return; }
      const item = { ...r, name, cents, kind, catId: $('#rCat', sheet).value, every: Number($('#rEvery', sheet).value), day: Number($('#rDay', sheet).value), start, auto, paused };
      // Una data d'inizio nel passato registrerebbe mesi arretrati: lo chiedo prima.
      if (auto && !paused) {
        const backlog = C.dueRecurring({ ...S, recs: [item] }, TODAY).length;
        if (backlog > 1 && !(await confirmSheet('Registrare i mesi passati?', `Partendo da ${esc(M.monthLabel(start).toLowerCase())} registro subito ${backlog} movimenti arretrati di «${esc(name)}».`, 'Sì, registra'))) { openRecEdit(rec); return; }
      }
      await save('recs', item);
      const n = await runRecurring();
      render(); openRecsSheet();
      toast(n ? `Salvata · registrati ${n} movimenti scaduti` : 'Ricorrente salvata');
    };
    if (rec) $('#rDel', sheet).onclick = async () => {
      if (!(await confirmSheet('Eliminare la ricorrente?', `«${esc(rec.name)}» non verrà più registrata. I movimenti già registrati restano.`, 'Elimina', true))) { openRecEdit(rec); return; }
      await remove('recs', rec.id); render(); openRecsSheet();
      toast('Ricorrente eliminata');
    };
  }

  /* ---------- Importazione ---------- */
  function openImportIntro() {
    openSheet({
      title: 'Importa estratto conto',
      body: `<div class="drop"><div class="big">${ico('file', 32)}</div><b>Scegli il file scaricato dalla tua banca</b><span class="small muted">CSV o Excel (.xlsx). Va bene anche il «.xls» che molte banche esportano come pagina web.</span>
        <button class="btn primary" id="pick">Scegli file</button></div>
        <div class="privacy"><span class="ico">${ico('lock')}</span><span>Il file viene letto <b>solo sul telefono</b>: non viene caricato da nessuna parte. Prima di salvare vedi l'anteprima e i doppioni.</span></div>
        <div class="small muted">Dove trovarlo: nell'app o nel sito della banca, cerca «Movimenti» → «Esporta» o «Scarica» e scegli CSV o Excel.</div>`,
    });
    $('#pick', sheet).onclick = () => $('#fileImport').click();
  }

  $('#fileImport').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      const kind = I.sniff(bytes);
      let rows;
      if (kind === 'xls-old') {
        openSheet({ title: 'Formato .xls vecchio', body: `<p style="margin:0">Questo file è nel vecchio formato Excel 97-2003, che non riesco a leggere sul telefono.</p><p class="muted" style="margin:0">Aprilo con Excel, Numbers o Fogli Google e salvalo come <b>.xlsx</b> o <b>CSV</b>, oppure scarica dalla banca la versione CSV.</p>` });
        return;
      }
      if (kind === 'xlsx') rows = await XlsxLite.read(bytes);
      else if (kind === 'html') rows = I.parseHTMLTable(I.decode(bytes));
      else rows = I.parseCSV(I.decode(bytes));
      if (!rows.length) throw new Error('Il file è vuoto.');
      openImportPreview(rows, I.detectColumns(rows), file.name);
    } catch (err) {
      console.error(err);
      openSheet({ title: 'Non riesco a leggere il file', body: `<p style="margin:0">${esc(err.message || 'Formato non riconosciuto.')}</p><p class="muted small" style="margin:0">Prova a scaricare dalla banca il formato CSV.</p>` });
    }
  });

  function openImportPreview(rows, map, fileName) {
    const learnMap = new Map(Object.entries(S.kv.learn || {}));
    const width = Math.max(...rows.map((r) => r.length));
    const header = map.header >= 0 ? rows[map.header] : [];
    const colName = (i) => (header[i] ? String(header[i]) : 'Colonna ' + (i + 1));
    let items = [], skipped = [];
    let split = map.amount < 0 && (map.debit >= 0 || map.credit >= 0);

    function compute() {
      const valid = map.date >= 0 && (split ? map.debit >= 0 || map.credit >= 0 : map.amount >= 0);
      if (!valid) { items = []; skipped = []; return false; }
      const m = { ...map };
      if (split) m.amount = -1; else { m.debit = -1; m.credit = -1; }
      const built = I.buildRows(rows, m);
      skipped = built.skipped;
      items = I.markDuplicates(built.rows, S.tx).map((r) => {
        const kind = r.cents < 0 ? 'out' : 'in';
        return { ...r, kind, abs: Math.abs(r.cents), catId: I.guessCategory(r.desc, kind, S.cats, learnMap), on: !r.dup, changed: false };
      });
      return true;
    }
    const sel = (id, val, allowNone) => `<select class="select" id="${id}">${allowNone ? `<option value="-1" ${val < 0 ? 'selected' : ''}>— nessuna —</option>` : ''}${Array.from({ length: width }, (_, i) => `<option value="${i}" ${i === val ? 'selected' : ''}>${esc(colName(i))}</option>`).join('')}</select>`;

    function paint() {
      const ok = compute();
      const chosen = items.filter((x) => x.on);
      const dups = items.filter((x) => x.dup === 'exact').length;
      const sim = items.filter((x) => x.dup === 'similar').length;
      const dates = items.map((x) => x.date).sort();
      openSheet({
        title: 'Anteprima importazione',
        tall: true,
        body: `<div class="small muted file-line">${ico('file', 16)} ${esc(fileName)}${dates.length ? ` · dal ${esc(M.shortDate(dates[0]))} al ${esc(M.shortDate(dates[dates.length - 1]))}` : ''}</div>
          <details class="card" style="padding:10px 14px" ${ok ? '' : 'open'}><summary style="font-weight:800;cursor:pointer">Colonne riconosciute ${ok ? '· ok' : '— da scegliere'}</summary>
            <div style="display:flex;flex-direction:column;gap:10px;margin-top:10px">
            <div class="field"><label for="mDate">Data</label>${sel('mDate', map.date)}</div>
            <div class="seg-ctl" id="mSplit"><button data-v="one" class="${split ? '' : 'on'}">Un importo con segno</button><button data-v="two" class="${split ? 'on' : ''}">Dare / Avere</button></div>
            ${split ? `<div class="two"><div class="field"><label for="mDebit">Uscite (dare)</label>${sel('mDebit', map.debit, true)}</div><div class="field"><label for="mCredit">Entrate (avere)</label>${sel('mCredit', map.credit, true)}</div></div>`
              : `<div class="field"><label for="mAmt">Importo</label>${sel('mAmt', map.amount)}</div>`}
            <div class="field"><label for="mDesc">Descrizione</label>${sel('mDesc', map.desc, true)}</div></div></details>
          ${ok ? `<div class="imp-sum"><span class="tag ok">${chosen.length} da importare</span>${dups ? `<span class="tag">${dups} ${dups === 1 ? 'doppione escluso' : 'doppioni esclusi'}</span>` : ''}${sim ? `<span class="tag warn">${sim} da controllare</span>` : ''}${skipped.length ? `<span class="tag">${skipped.length} ${skipped.length === 1 ? 'riga saltata' : 'righe saltate'}</span>` : ''}</div>
            ${sim ? `<div class="banner warn small"><span class="ico">${ico('alert')}</span><div class="grow">«Da controllare»: stessa data e stesso importo di un movimento che hai già (inserito a mano o ricorrente). Li ho lasciati senza spunta: spuntali solo se sono spese diverse.</div></div>` : ''}
            ${dups ? `<div class="small muted">I doppioni hanno stessa data, importo e descrizione di movimenti già salvati: li ho esclusi, puoi comunque spuntarli.</div>` : ''}
            <div class="card flush" id="impList">${items.map((x, i) => `<div class="imp-row ${x.on ? '' : 'off'}" data-i="${i}"><input type="checkbox" ${x.on ? 'checked' : ''} aria-label="Importa riga ${x.line}">
              <div style="min-width:0"><div class="d">${esc(M.shortDate(x.date))}</div><div class="t">${esc(x.desc || '(senza descrizione)')}</div></div>
              <div class="a num ${x.kind === 'in' ? 'in' : ''}">${x.kind === 'in' ? '+' : '−'}${esc(fmt(x.abs))}</div>
              <div class="meta"><select class="select" data-cat="${i}">${catsOf(x.kind).map((c) => `<option value="${c.id}" ${c.id === x.catId ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select>
              ${x.dup === 'exact' ? '<span class="tag">Doppione</span>' : x.dup === 'similar' ? '<span class="tag warn">Da controllare</span>' : ''}</div></div>`).join('') || '<div class="empty">Nessun movimento valido trovato.</div>'}</div>
            ${skipped.length ? `<details class="small muted"><summary>Righe saltate (${skipped.length})</summary>${skipped.slice(0, 30).map((s) => `<div>Riga ${s.line}: ${esc(s.reason)} — ${esc(s.raw.slice(0, 70))}</div>`).join('')}</details>` : ''}`
            : '<div class="banner warn"><span class="ico">' + ico('info') + '</span><div class="grow">Scegli almeno la colonna della data e quella dell\'importo.</div></div>'}`,
        foot: `<button class="btn primary block" id="impGo" ${chosen.length ? '' : 'disabled'}>${chosen.length ? `Importa ${chosen.length} ${chosen.length === 1 ? 'movimento' : 'movimenti'}` : 'Niente da importare'}</button>`,
      });
      const bindSel = (id, key) => { const s = $('#' + id, sheet); if (s) s.onchange = () => { map[key] = Number(s.value); paint(); }; };
      bindSel('mDate', 'date'); bindSel('mAmt', 'amount'); bindSel('mDebit', 'debit'); bindSel('mCredit', 'credit'); bindSel('mDesc', 'desc');
      $('#mSplit', sheet).onclick = (e) => { const b = e.target.closest('button'); if (!b) return; split = b.dataset.v === 'two'; paint(); };
      const list = $('#impList', sheet);
      if (list) {
        list.addEventListener('change', (e) => {
          const rowEl = e.target.closest('[data-i]'); if (!rowEl) return;
          const it = items[Number(rowEl.dataset.i)];
          if (e.target.type === 'checkbox') { it.on = e.target.checked; rowEl.classList.toggle('off', !it.on); }
          else if (e.target.dataset.cat) { it.catId = e.target.value; it.changed = true; }
          const n = items.filter((x) => x.on).length;
          const go = $('#impGo', sheet);
          go.disabled = !n; go.textContent = n ? `Importa ${n} ${n === 1 ? 'movimento' : 'movimenti'}` : 'Niente da importare';
          const tag = $('.imp-sum .tag.ok', sheet); if (tag) tag.textContent = n + ' da importare';
        });
      }
      $('#impGo', sheet).onclick = async () => {
        const batch = uid();
        const chosenNow = items.filter((x) => x.on);
        const txs = chosenNow.map((x) => ({ id: uid(), date: x.date, cents: x.abs, kind: x.kind, catId: x.catId, note: '', desc: x.desc, src: 'import', batch, createdAt: Date.now() }));
        await save('tx', txs);
        const lm = { ...(S.kv.learn || {}) };
        for (const x of chosenNow) if (x.changed && x.desc) lm[x.kind + '|' + I.normDesc(x.desc)] = x.catId;
        await setKV('learn', lm);
        closeSheet();
        const last = txs.map((t) => t.date).sort().pop();
        if (last) ym = M.monthOf(last);
        setView('mov');
        toast(`Importati ${txs.length} movimenti`, { label: 'Annulla', fn: async () => { await remove('tx', txs.map((t) => t.id)); render(); toast('Importazione annullata'); } }, 7000);
      };
    }
    paint();
  }

  /* ---------- Esportazione e backup ---------- */
  async function saveFile(blob, name) {
    const file = new File([blob], name, { type: blob.type });
    if (navigator.canShare && navigator.canShare({ files: [file] }) && /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent)) {
      try { await navigator.share({ files: [file], title: name }); return true; }
      catch (e) { if (e.name === 'AbortError') return false; }
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    return true;
  }
  const csvCell = (s) => { const v = String(s ?? ''); return /[;"\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };

  async function exportCSV() {
    if (!S.tx.length) { toast('Nessun movimento da esportare'); return; }
    const head = ['Data', 'Tipo', 'Categoria', 'Importo', 'Nota', 'Descrizione banca', 'Origine', 'Esempio'];
    const src = { manual: 'A mano', import: 'Importato', recurring: 'Ricorrente' };
    const lines = S.tx.slice().sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0)).map((t) => {
      const c = catById(t.catId);
      return [t.date.split('-').reverse().join('/'), t.kind === 'in' ? 'Entrata' : 'Uscita', c ? c.name : '', M.plain(t.kind === 'in' ? t.cents : -t.cents), t.note, t.desc, src[t.src] || '', t.demo ? 'sì' : ''].map(csvCell).join(';');
    });
    const blob = new Blob(['﻿' + head.join(';') + '\r\n' + lines.join('\r\n') + '\r\n'], { type: 'text/csv;charset=utf-8' });
    if (await saveFile(blob, `i-miei-soldi-movimenti-${TODAY}.csv`)) toast(`Esportati ${S.tx.length} movimenti`);
  }

  async function doBackup() {
    const data = { app: 'i-miei-soldi', format: 1, version: VERSION, exportedAt: new Date().toISOString(), tx: S.tx, cats: S.cats, recs: S.recs, goals: S.goals, kv: { ...S.kv, lastBackup: undefined } };
    const blob = new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' });
    if (await saveFile(blob, `i-miei-soldi-backup-${TODAY}.json`)) {
      await setKV('lastBackup', Date.now());
      render();
      toast('Backup creato: conservalo in un posto sicuro');
    }
  }

  function validBackup(d) {
    if (!d || d.app !== 'i-miei-soldi' || !Array.isArray(d.tx) || !Array.isArray(d.cats)) return 'Non è un backup di «I miei soldi».';
    const intOk = (n) => Number.isSafeInteger(n);
    for (const t of d.tx) if (!t.id || !/^\d{4}-\d{2}-\d{2}$/.test(t.date) || !intOk(t.cents) || !['in', 'out'].includes(t.kind)) return 'Il backup contiene un movimento non valido.';
    for (const g of d.goals || []) if (!intOk(g.target) || !(g.deposits || []).every((x) => intOk(x.cents))) return 'Il backup contiene un obiettivo non valido.';
    for (const r of d.recs || []) if (!intOk(r.cents)) return 'Il backup contiene una ricorrente non valida.';
    return null;
  }

  $('#fileRestore').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    let d;
    try { d = JSON.parse(await file.text()); } catch (err) { toast('File non leggibile'); return; }
    const errMsg = validBackup(d);
    if (errMsg) { toast(errMsg, null, 5000); return; }
    const when = d.exportedAt ? new Date(d.exportedAt).toLocaleDateString('it-IT') : 'data sconosciuta';
    const ok = await confirmSheet('Ripristinare il backup?', `Il backup del ${esc(when)} contiene <b>${d.tx.length} movimenti</b>, ${(d.goals || []).length} obiettivi e ${(d.recs || []).length} ricorrenti.<br><br>Sostituirà i dati attuali di questo telefono (${S.tx.length} movimenti).`, 'Ripristina', true);
    if (!ok) return;
    const kv = { ...(d.kv || {}), onboarded: true, lastBackup: Date.now(), theme: S.kv.theme };
    await DB.replaceAll({ tx: d.tx, cats: d.cats, recs: d.recs || [], goals: d.goals || [], kv });
    await load();
    toast('Backup ripristinato');
  });

  function openPrivacy() {
    openSheet({
      title: 'Dove sono i miei dati',
      body: `<div class="privacy"><span class="ico">${ico('phone')}</span><span>Tutto è salvato <b>solo su questo telefono</b>, nella memoria del browser (IndexedDB), legata a questo indirizzo web. Nessun server, nessun account, nessun invio.</span></div>
        <div class="privacy"><span class="ico">${ico('bank')}</span><span>L'app <b>non si collega alla banca</b> e non ti chiede mai password, IBAN o numeri di carta.</span></div>
        <div class="privacy"><span class="ico">${ico('alert')}</span><span>Se cancelli i dati del browser, disinstalli l'app o cambi telefono, i dati spariscono. Per spostarli usa <b>Backup completo</b> e poi <b>Ripristina</b> sull'altro telefono.</span></div>
        <div class="small muted" id="storeInfo"></div>`,
    });
    if (navigator.storage && navigator.storage.persisted) {
      Promise.all([navigator.storage.persisted(), navigator.storage.estimate ? navigator.storage.estimate() : {}]).then(([p, est]) => {
        const kb = est && est.usage ? Math.round(est.usage / 1024) : null;
        const el = $('#storeInfo', sheet);
        if (el) el.textContent = (p ? 'Memoria protetta: il browser non la cancella da solo.' : 'Memoria standard: il browser potrebbe liberarla se il telefono è pieno. Installa l\'app sulla schermata Home per proteggerla meglio.') + (kb != null ? ` Spazio usato: circa ${kb} kB.` : '');
      });
    }
  }

  async function wipeAll() {
    const ok = await confirmSheet('Cancellare tutto?', `Elimino ${S.tx.length} movimenti, ${S.goals.length} obiettivi, ${S.recs.length} ricorrenti e le categorie personalizzate. <b>Non si può annullare.</b> Ti consiglio prima un backup.`, 'Cancella tutto', true);
    if (!ok) return;
    S.cats = [];
    const cats = ensureDefaultCats();
    await DB.replaceAll({ tx: [], cats, recs: [], goals: [], kv: { onboarded: true, theme: S.kv.theme } });
    await load();
    setView('home');
    toast('Dati cancellati');
  }

  /* ---------- Avvio ---------- */
  async function load() {
    const data = await DB.loadAll();
    Object.assign(S, { tx: data.tx || [], cats: data.cats || [], recs: data.recs || [], goals: data.goals || [], kv: data.kv || {} });
    const fresh = ensureDefaultCats();
    if (fresh.length) await DB.put('cats', fresh);
    applyTheme();
    await runRecurring();
    render();
  }

  // Al ritorno sull'app (anche il giorno dopo) aggiorno la data e le ricorrenti.
  document.addEventListener('visibilitychange', async () => {
    if (document.visibilityState !== 'visible') return;
    const t = M.today();
    if (t !== TODAY) {
      if (ym === M.monthOf(TODAY)) ym = M.monthOf(t);
      TODAY = t;
    }
    if (await runRecurring()) render(); else if (wrap.hidden) render();
  });

  const start = location.hash.slice(1);
  if (['home', 'mov', 'goals', 'more'].includes(start)) view = start;
  load().then(() => setView(view)).catch((e) => { console.error(e); document.body.insertAdjacentHTML('afterbegin', '<p style="padding:20px">Errore di avvio: ' + esc(e.message) + '</p>'); });

  // Aggiornamenti: controllo a ogni apertura; quando arriva una versione nuova ricarico una volta.
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    const hadController = !!navigator.serviceWorker.controller;
    let reloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadController || reloaded || !wrap.hidden) return; // mai a metà di un inserimento
      reloaded = true;
      location.reload();
    });
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('sw.js').then((reg) => {
        reg.update().catch(() => {});
        document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reg.update().catch(() => {}); });
      }).catch(() => {});
    });
  }
})();

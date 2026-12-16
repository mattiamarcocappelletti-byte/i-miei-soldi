/* Calcoli del mese: saldo, «puoi ancora spendere», budget, ricorrenti, obiettivi.
   Tutto in centesimi interi. Funzioni pure: ricevono lo stato e restituiscono numeri. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./money.js'));
  else root.Calc = factory(root.Money);
})(typeof self !== 'undefined' ? self : this, function (M) {
  'use strict';

  const sum = (arr, f) => arr.reduce((a, x) => a + f(x), 0);

  /* ---------- Ricorrenti ---------- */

  // Data della ricorrenza nel mese ym, o null se quel mese non tocca.
  function recDate(rec, ym) {
    const diff = M.monthDiff(rec.start, ym);
    if (diff < 0) return null;
    if (diff % (rec.every || 1) !== 0) return null;
    if (rec.end && ym > rec.end) return null;
    const y = Number(ym.slice(0, 4)), m = Number(ym.slice(5, 7));
    return M.iso(y, m, Math.min(rec.day || 1, M.daysInMonth(y, m)));
  }
  const recKey = (rec, ym) => rec.id + '@' + ym;

  function registeredKeys(txs) {
    const s = new Set();
    for (const t of txs) if (t.recKey) s.add(t.recKey);
    return s;
  }

  // Ricorrenze già scadute (fino a oggi) non ancora registrate né saltate. Al massimo 12 mesi indietro.
  function dueRecurring(state, todayIso) {
    const reg = registeredKeys(state.tx);
    const nowYm = M.monthOf(todayIso);
    const out = [];
    for (const rec of state.recs) {
      if (rec.paused) continue;
      let ym = rec.start > M.monthAdd(nowYm, -12) ? rec.start : M.monthAdd(nowYm, -12);
      for (; ym <= nowYm; ym = M.monthAdd(ym, 1)) {
        const date = recDate(rec, ym);
        if (!date || date > todayIso) continue;
        const key = recKey(rec, ym);
        if (reg.has(key) || (rec.skipped || []).includes(ym)) continue;
        out.push({ rec, ym, date, key });
      }
    }
    return out.sort((a, b) => (a.date < b.date ? -1 : 1));
  }

  // Ricorrenze del mese ym ancora da registrare (in arrivo o da confermare).
  function pendingInMonth(state, ym, todayIso) {
    if (ym < M.monthOf(todayIso)) return [];
    const reg = registeredKeys(state.tx);
    const out = [];
    for (const rec of state.recs) {
      if (rec.paused) continue;
      const date = recDate(rec, ym);
      if (!date) continue;
      const key = recKey(rec, ym);
      if (reg.has(key) || (rec.skipped || []).includes(ym)) continue;
      out.push({ rec, ym, date, key, due: date <= todayIso });
    }
    return out.sort((a, b) => (a.date < b.date ? -1 : 1));
  }

  // Costo mensile medio di una ricorrenza (per la lista: «≈ 45,00 € al mese»).
  const recMonthly = (rec) => M.ceilDiv(rec.cents, rec.every || 1);

  /* ---------- Obiettivi ---------- */

  function goalStatus(goal, todayIso) {
    const ym = M.monthOf(todayIso);
    const deps = goal.deposits || [];
    const saved = sum(deps, (d) => d.cents);
    // I soldi «già messi da parte» alla creazione (initial) non vengono dalle entrate di questo mese.
    const thisMonth = sum(deps.filter((d) => !d.initial && M.monthOf(d.date) === ym), (d) => d.cents);
    const startSaved = saved - thisMonth;
    const missing = Math.max(0, goal.target - saved);
    const dlYm = M.monthOf(goal.deadline);
    const monthsLeft = Math.max(1, M.monthDiff(ym, dlYm) + 1); // mese corrente compreso
    const expired = goal.deadline < todayIso && saved < goal.target;
    const done = saved >= goal.target;
    // La quota si calcola su quanto mancava a inizio mese: non cambia mentre versi.
    const quota = done ? 0 : M.ceilDiv(Math.max(0, goal.target - startSaved), monthsLeft);
    const leftThisMonth = done ? 0 : Math.max(0, quota - thisMonth);
    return {
      saved, missing, thisMonth, monthsLeft, quota, leftThisMonth, expired, done,
      pct: Math.min(100, M.pct(Math.max(0, saved), goal.target) || 0),
    };
  }

  /* ---------- Mese ---------- */

  function inMonth(txs, ym) {
    return txs.filter((t) => M.monthOf(t.date) === ym);
  }

  // dayLimit: conta solo fino a quel giorno del mese (per confrontare lo stesso periodo).
  function byCategory(txs, ym, kind = 'out', dayLimit) {
    const map = new Map();
    for (const t of inMonth(txs, ym)) {
      if (t.kind !== kind) continue;
      if (dayLimit && Number(t.date.slice(8, 10)) > dayLimit) continue;
      map.set(t.catId, (map.get(t.catId) || 0) + t.cents);
    }
    return map;
  }

  // Spesa cumulata giorno per giorno (centesimi interi): out[i] = totale dal giorno 1 al giorno i+1.
  // upTo: ferma la serie a quel giorno (mese in corso); i giorni dopo restano fuori.
  function dailyCumulative(txs, ym, kind = 'out', upTo) {
    const [y, m] = ym.split('-').map(Number);
    const days = M.daysInMonth(y, m);
    const last = upTo ? Math.min(upTo, days) : days;
    const perDay = new Array(days).fill(0);
    for (const t of inMonth(txs, ym)) {
      if (t.kind !== kind) continue;
      perDay[Number(t.date.slice(8, 10)) - 1] += t.cents;
    }
    const out = [];
    let run = 0;
    for (let i = 0; i < last; i++) { run += perDay[i]; out.push(run); }
    return out;
  }

  function budgetLevel(spent, budget) {
    if (!budget) return 'none';
    if (spent * 100 >= budget * 100) return 'over';
    if (spent * 100 >= budget * 80) return 'warn';
    return 'ok';
  }

  function budgets(state, ym) {
    const spent = byCategory(state.tx, ym, 'out');
    return state.cats
      .filter((c) => c.kind === 'out' && c.budget > 0)
      .map((c) => {
        const s = spent.get(c.id) || 0;
        return { cat: c, spent: s, budget: c.budget, left: c.budget - s, pct: M.pct(s, c.budget), level: budgetLevel(s, c.budget) };
      })
      .sort((a, b) => (b.pct || 0) - (a.pct || 0));
  }

  // Soglia superata con una nuova spesa: 100, 80 oppure null.
  function crossed(before, after, budget) {
    if (!budget) return null;
    if (before < budget && after >= budget) return 100;
    if (before * 100 < budget * 80 && after * 100 >= budget * 80) return 80;
    return null;
  }

  function summary(state, ym, todayIso) {
    const txs = inMonth(state.tx, ym);
    const income = sum(txs.filter((t) => t.kind === 'in'), (t) => t.cents);
    const expense = sum(txs.filter((t) => t.kind === 'out'), (t) => t.cents);
    const balance = income - expense;

    const nowYm = M.monthOf(todayIso);
    const pend = pendingInMonth(state, ym, todayIso);
    const upcomingOut = sum(pend.filter((p) => p.rec.kind === 'out'), (p) => p.rec.cents);
    const upcomingIn = sum(pend.filter((p) => p.rec.kind === 'in'), (p) => p.rec.cents);

    let goalsDeposited = 0, goalsLeft = 0;
    for (const g of state.goals) {
      goalsDeposited += sum((g.deposits || []).filter((d) => !d.initial && M.monthOf(d.date) === ym), (d) => d.cents);
      if (ym === nowYm) goalsLeft += goalStatus(g, todayIso).leftThisMonth;
    }

    const budgetTotal = sum(state.cats.filter((c) => c.kind === 'out'), (c) => c.budget || 0);
    let mode, available;
    if (income + upcomingIn > 0) {
      mode = 'income';
      available = income + upcomingIn - expense - upcomingOut - goalsDeposited - goalsLeft;
    } else if (budgetTotal > 0) {
      mode = 'budget';
      available = budgetTotal - expense - upcomingOut - goalsDeposited - goalsLeft;
    } else {
      mode = 'none';
      available = null;
    }

    let daysLeft = null, perDay = null;
    if (ym === nowYm) {
      const y = Number(ym.slice(0, 4)), m = Number(ym.slice(5, 7));
      daysLeft = M.daysInMonth(y, m) - Number(todayIso.slice(8, 10)) + 1; // oggi compreso
      if (available != null && available > 0) perDay = Math.floor(available / daysLeft);
    }

    return {
      ym, income, expense, balance, upcomingOut, upcomingIn, goalsDeposited, goalsLeft,
      budgetTotal, mode, available, daysLeft, perDay, pending: pend, count: txs.length,
    };
  }

  // Confronto per categoria con il mese precedente.
  // dayLimit facoltativo: «stesso periodo» (es. dal 1 al 16 di entrambi i mesi).
  function compare(state, ym, dayLimit) {
    const prevYm = M.monthAdd(ym, -1);
    const cur = byCategory(state.tx, ym, 'out', dayLimit);
    const prev = byCategory(state.tx, prevYm, 'out', dayLimit);
    const ids = new Set([...cur.keys(), ...prev.keys()]);
    const rows = [...ids].map((id) => {
      const c = cur.get(id) || 0, p = prev.get(id) || 0;
      return { catId: id, cur: c, prev: p, diff: c - p, pct: p ? M.pct(c - p, p) : null };
    }).sort((a, b) => Math.max(b.cur, b.prev) - Math.max(a.cur, a.prev));
    const totCur = sum(rows, (r) => r.cur), totPrev = sum(rows, (r) => r.prev);
    return { prevYm, dayLimit: dayLimit || null, rows, totCur, totPrev, diff: totCur - totPrev, pct: totPrev ? M.pct(totCur - totPrev, totPrev) : null };
  }

  return {
    recDate, recKey, dueRecurring, pendingInMonth, recMonthly,
    goalStatus, inMonth, byCategory, dailyCumulative, budgets, budgetLevel, crossed, summary, compare,
  };
});

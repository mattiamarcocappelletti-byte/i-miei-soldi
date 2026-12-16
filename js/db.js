/* Archivio sul dispositivo (IndexedDB). Nessun dato lascia il telefono. */
(function (root) {
  'use strict';
  const DB_NAME = 'i-miei-soldi';
  const DB_VERSION = 1;
  const STORES = ['tx', 'cats', 'recs', 'goals'];
  let dbp = null;
  let memory = null; // se IndexedDB non c'è (navigazione privata su alcuni browser)

  function open() {
    if (dbp) return dbp;
    dbp = new Promise((resolve, reject) => {
      if (typeof indexedDB === 'undefined') return reject(new Error('no idb'));
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        for (const s of STORES) if (!db.objectStoreNames.contains(s)) db.createObjectStore(s, { keyPath: 'id' });
        if (!db.objectStoreNames.contains('kv')) db.createObjectStore('kv');
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
      req.onblocked = () => reject(new Error('blocked'));
    });
    return dbp;
  }

  function memInit() {
    if (!memory) {
      memory = { kv: new Map() };
      for (const s of STORES) memory[s] = new Map();
    }
    return memory;
  }

  const done = (t) => new Promise((res, rej) => { t.oncomplete = () => res(); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error); });
  const wrap = (r) => new Promise((res, rej) => { r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });

  async function withDB(fnIdb, fnMem) {
    if (!memory) {
      try { return await fnIdb(await open()); }
      catch (e) { if (e && e.message !== 'no idb') console.warn('IndexedDB non disponibile, dati solo in memoria', e); memInit(); DB.volatile = true; }
    }
    return fnMem(memory);
  }

  const DB = {
    volatile: false,
    async loadAll() {
      return withDB(async (db) => {
        const t = db.transaction(STORES.concat('kv'), 'readonly');
        const out = {};
        for (const s of STORES) out[s] = await wrap(t.objectStore(s).getAll());
        const kvStore = t.objectStore('kv');
        const keys = await wrap(kvStore.getAllKeys());
        const vals = await wrap(kvStore.getAll());
        out.kv = {};
        keys.forEach((k, i) => { out.kv[k] = vals[i]; });
        return out;
      }, (m) => {
        const out = { kv: Object.fromEntries(m.kv) };
        for (const s of STORES) out[s] = [...m[s].values()];
        return out;
      });
    },
    async put(store, items) {
      const arr = Array.isArray(items) ? items : [items];
      return withDB(async (db) => {
        const t = db.transaction(store, 'readwrite');
        for (const it of arr) t.objectStore(store).put(it);
        await done(t);
      }, (m) => { for (const it of arr) m[store].set(it.id, it); });
    },
    async del(store, ids) {
      const arr = Array.isArray(ids) ? ids : [ids];
      return withDB(async (db) => {
        const t = db.transaction(store, 'readwrite');
        for (const id of arr) t.objectStore(store).delete(id);
        await done(t);
      }, (m) => { for (const id of arr) m[store].delete(id); });
    },
    async setKV(key, value) {
      return withDB(async (db) => {
        const t = db.transaction('kv', 'readwrite');
        t.objectStore('kv').put(value, key);
        await done(t);
      }, (m) => { m.kv.set(key, value); });
    },
    // Sostituisce tutto (ripristino da backup) in un'unica transazione.
    async replaceAll(data) {
      return withDB(async (db) => {
        const t = db.transaction(STORES.concat('kv'), 'readwrite');
        for (const s of STORES.concat('kv')) t.objectStore(s).clear();
        for (const s of STORES) for (const it of data[s] || []) t.objectStore(s).put(it);
        for (const [k, v] of Object.entries(data.kv || {})) t.objectStore('kv').put(v, k);
        await done(t);
      }, (m) => {
        for (const s of STORES) { m[s].clear(); for (const it of data[s] || []) m[s].set(it.id, it); }
        m.kv = new Map(Object.entries(data.kv || {}));
      });
    },
  };

  root.DB = DB;
})(self);

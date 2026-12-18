'use strict';
// Samstilling: speglar öll 'mitt-ar…' gildi í localStorage yfir í einkagagnagrunn
// notandans í Claude, svo sömu gögn birtist í tölvu og síma. Síðasta breyting vinnur.
(() => {
  const PREFIX = 'mitt-ar', SKIP = new Set(['mitt-ar-snapshots']), META = 'mitt-sync-meta', CH = 200000;
  let ls;
  try {ls = window.localStorage; ls.getItem(META);} catch {return;}
  const origSet = Storage.prototype.setItem, origRemove = Storage.prototype.removeItem;
  let meta = {};
  try {meta = JSON.parse(ls.getItem(META) || '{}') || {};} catch {}
  const saveMeta = () => {try {origSet.call(ls, META, JSON.stringify(meta));} catch {}};
  const tracked = k => typeof k === 'string' && k.startsWith(PREFIX) && !SKIP.has(k);
  const docId = k => k.replace(/[^A-Za-z0-9_-]/g, '_');

  let db = null, base = null, pulled = false, applying = false, timer = null, busy = false;
  const pending = new Set(), early = new Set();

  function touched(k) {
    if (applying || !tracked(k)) return;
    if (!pulled) {early.add(k); return;}
    meta[k] = Date.now(); saveMeta(); queue(k);
  }
  Storage.prototype.setItem = function (k, v) {
    origSet.call(this, k, v);
    if (this === ls) touched(String(k));
  };
  Storage.prototype.removeItem = function (k) {
    origRemove.call(this, k);
    if (this === ls) touched(String(k));
  };

  function queue(k) {
    pending.add(k);
    clearTimeout(timer);
    timer = setTimeout(flush, 1200);
  }
  async function flush() {
    if (!db || busy) return;
    busy = true;
    try {
      for (const k of [...pending]) {
        pending.delete(k);
        try {await push(k);} catch (e) {pending.add(k);}
      }
    } finally {busy = false;}
    if (pending.size) timer = setTimeout(flush, 5000);
  }
  async function push(k) {
    const v = ls.getItem(k), id = docId(k), t = meta[k] || Date.now();
    const chunks = [];
    if (v != null) for (let i = 0; i < v.length; i += CH) chunks.push(v.slice(i, i + CH));
    const old = known[k]?.n || 0;
    for (let i = 0; i < chunks.length; i++) await db.doc(base + '/' + id + '~' + i).set({k, i, c: chunks[i]});
    for (let i = chunks.length; i < old; i++) {try {await db.doc(base + '/' + id + '~' + i).delete();} catch {}}
    await db.doc(base + '/' + id).set({k, t, n: chunks.length, del: v == null});
    known[k] = {t, n: chunks.length};
  }

  const known = {};
  async function pull() {
    const snap = await db.collection(base).get();
    const heads = {}, parts = {};
    for (const d of snap.docs) {
      const x = d.data();
      if (!x || typeof x.k !== 'string') continue;
      if (typeof x.t === 'number') heads[x.k] = x;
      else if (typeof x.c === 'string') (parts[x.k] ||= [])[x.i] = x.c;
    }
    let changed = false;
    applying = true;
    try {
      for (const [k, h] of Object.entries(heads)) {
        known[k] = {t: h.t, n: h.n};
        if (!tracked(k) || h.t <= (meta[k] || 0)) continue;
        if (h.del) {origRemove.call(ls, k);}
        else {
          const p = parts[k] || [];
          if (p.length < h.n || p.slice(0, h.n).some(c => typeof c !== 'string')) continue;
          const v = p.slice(0, h.n).join('');
          if (ls.getItem(k) === v) {meta[k] = h.t; continue;}
          try {origSet.call(ls, k, v);} catch {continue;}
        }
        meta[k] = h.t; changed = true; early.delete(k);
      }
    } finally {applying = false;}
    // Staðbundin gildi sem eru nýrri en í skýinu (eða ekki þar) fara upp.
    for (let i = 0; i < ls.length; i++) {
      const k = ls.key(i);
      if (!tracked(k)) continue;
      if (!meta[k] || early.has(k)) {
        if (heads[k]) continue; // skýið á þetta gildi; ekki skrifa yfir það með upphafsgildum
        meta[k] = Date.now();
      }
      if (!heads[k] || meta[k] > heads[k].t) pending.add(k);
    }
    early.clear();
    saveMeta();
    pulled = true;
    if (pending.size) flush();
    return changed;
  }

  async function start() {
    if (!window.claude?.use) {pulled = true; return;}
    try {
      const [d, u] = await Promise.all([window.claude.use('db'), window.claude.use('user')]);
      if (!d || !u) {pulled = true; return;}
      const uid = await u.id();
      if (!uid) {pulled = true; return;}
      db = d; base = 'data/users/' + uid;
      if (await pull()) location.reload();
    } catch (e) {pulled = true;}
  }
  start();
  let lastPull = Date.now();
  document.addEventListener('visibilitychange', async () => {
    if (document.visibilityState !== 'visible' || !db || Date.now() - lastPull < 15000) return;
    lastPull = Date.now();
    try {await flush(); if (await pull()) location.reload();} catch {}
  });
  window.addEventListener('pagehide', () => {if (pending.size) flush();});
})();

// Spurningar og skilaboð inni á síðunni (vafraglugginn confirm/alert er lokaður hér).
window.mittAsk = (question, okLabel = 'Já, halda áfram', cancelLabel = 'Hætta við') => new Promise(resolve => {
  const d = document.createElement('dialog');
  d.className = 'mitt-ask';
  const p = document.createElement('p');
  p.textContent = question;
  p.style.cssText = 'margin:0 0 16px;font-size:1rem;line-height:1.5';
  const row = document.createElement('div');
  row.style.cssText = 'display:flex;gap:10px;justify-content:flex-end;flex-wrap:wrap';
  const mk = (label, cls, val) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'pill ' + cls; b.textContent = label;
    b.onclick = () => {d.close(); d.remove(); resolve(val);};
    return b;
  };
  if (cancelLabel) row.append(mk(cancelLabel, '', false));
  row.append(mk(okLabel, 'primary', true));
  d.append(p, row);
  d.addEventListener('cancel', e => {e.preventDefault(); d.close(); d.remove(); resolve(false);});
  document.body.append(d);
  d.showModal();
});
window.mittTell = message => window.mittAsk(message, 'Í lagi', null);

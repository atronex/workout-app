/* Speicher: sofort lokal im Browser (localStorage), zusätzlich im Konto: Firebase (cloud.js)
   oder der private Bereich des Claude-Kontos, wenn die App als Claude-Artefakt läuft.

   Dokumente im Konto: "core" = Übungen, Pläne, Einstellungen; "live" = laufendes Training;
   "body" = Körperdaten und Gewichtsverlauf; "m-JJJJ-MM" = Trainings eines Monats; "meta" = Marke, an der andere Geräte Änderungen erkennen.

   Abgleich je Eintrag (ein Training, ein Plan, eine Übung, eine Einstellung), nicht je Dokument:
   S.base merkt sich, wie jeder Eintrag beim letzten Abgleich aussah. Hat ihn nur eine Seite geändert
   oder gelöscht, gilt deren Stand. Uhrzeiten der Geräte spielen dafür keine Rolle. */
const Store = (() => {
  const KEY = 'workout.v1', SETS = ['plan', 'sound', 'disc', 'restDef', 'sideDef', 'lang', 'exLang', 'theme', 'tone', 'accent', 'warmTip'];
  const blank = () => ({ v: 1, ex: [], exo: {}, plans: [], plan: null, cur: null, rest: null, sound: true, disc: [20, 15, 10, 5, 2.5, 1.25], restDef: 90, sideDef: 'auto', lang: null, exLang: null, theme: 'auto', tone: 'violet', accent: null, warmTip: true, body: null, bw: {}, sessions: [], base: {}, u: {}, synced: false, account: null });
  let S = blank(), col = null, timer = 0, status = 'local', localOk = true, lastOk = 0, seen = null, why = '', gen = 0, retry = 0, notify = () => {}, chain = Promise.resolve();
  const month = ts => { const d = new Date(ts); return `m-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; };
  const clone = x => JSON.parse(JSON.stringify(x));
  const hash = x => { const s = JSON.stringify(x); let a = 5381, b = 52711; for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); a = (a * 33 ^ c) >>> 0; b = (b * 31 ^ c) >>> 0; } return a.toString(36) + b.toString(36); };

  // ---------- Dokumente <-> Einträge ----------
  const pack = (id, x) => x.map(i => [id + i.id, i]);
  function localItems() {
    const out = { core: new Map([...pack('ex/', S.ex), ...pack('plans/', S.plans), ...Object.entries(S.exo).map(([k, v]) => ['exo/' + k, v]), ...SETS.map(k => ['set/' + k, S[k] ?? null])]), live: new Map([['live', { cur: S.cur || null, rest: S.cur ? S.rest || null : null }]]) };
    const b = [...(S.body ? [['set/body', S.body]] : []), ...Object.entries(S.bw).map(([k, v]) => ['bw/' + k, v])]; if (b.length) out.body = new Map(b);
    S.sessions.forEach(s => { if (!s.demo) (out[month(s.start)] ||= new Map()).set(s.id, s); });
    return out;
  }
  function docItems(k, d) {
    if (!d) return new Map();
    if (k === 'live') return new Map([['live', { cur: d.cur || null, rest: d.rest || null }]]);
    if (k === 'body') return new Map([...(d.body ? [['set/body', d.body]] : []), ...Object.entries(d.bw || {}).map(([a, v]) => ['bw/' + a, v])]);
    if (k !== 'core') return new Map((d.sessions || []).map(s => [s.id, s]));
    return new Map([...pack('ex/', d.ex || []), ...pack('plans/', d.plans || []), ...Object.entries(d.exo || {}).map(([a, v]) => ['exo/' + a, v]), ...SETS.filter(a => a in d).map(a => ['set/' + a, d[a] ?? null])]);
  }
  function toDoc(k, m) {
    if (k === 'live') return m.get('live');
    if (k === 'body') return { body: m.get('set/body') || null, bw: Object.fromEntries([...m].filter(([i]) => i.startsWith('bw/')).map(([i, v]) => [i.slice(3), v])) };
    if (k !== 'core') return { sessions: [...m.values()].sort((a, b) => a.start - b.start) };
    const d = { ex: [], plans: [], exo: {} };
    for (const [id, v] of m) { const i = id.indexOf('/'), t = id.slice(0, i), n = id.slice(i + 1); if (t === 'exo') d.exo[n] = v; else if (t === 'set') d[n] = v; else d[t].push(v); }
    return d;
  }
  const hashes = m => Object.fromEntries([...m].map(([id, v]) => [id, hash(v)]));

  // Dreiwege-Abgleich: hier (A), Konto (B), Stand beim letzten Abgleich (base)
  function merge(A, B, base, preferB) {
    const out = new Map(); let pullN = 0, pushN = 0;
    for (const id of new Set([...A.keys(), ...B.keys()])) {
      const a = A.get(id), b = B.get(id), ha = A.has(id) ? hash(a) : null, hb = B.has(id) ? hash(b) : null, h = base?.[id] ?? null;
      let take = 'a';
      if (ha === hb || hb === h) take = 'a';                       // gleich, oder nur hier geändert/gelöscht
      else if (ha === h) take = 'b';                               // nur im Konto geändert/gelöscht
      else if (ha === null) take = 'b'; else if (hb === null) take = 'a'; // ändern schlägt löschen
      else if (a === null || b === null) take = a === null ? 'b' : 'a'; // z. B. noch kein aktiver Plan im Konto
      else if (!!a.ed !== !!b.ed) take = a.ed ? 'a' : 'b';         // von Hand korrigiert schlägt importiert
      else take = preferB ? 'b' : 'a';
      const has = take === 'a' ? ha !== null : hb !== null; if (has) out.set(id, take === 'a' ? a : b);
      if (take === 'b' && ha !== hb) pullN++; if (take === 'a' && ha !== hb) pushN++;
    }
    return { out, pullN, pushN };
  }
  function apply(k, m) { // Ergebnis in S übernehmen
    const d = toDoc(k, m);
    if (k === 'live') { S.cur = d.cur; S.rest = d.rest; }
    else if (k === 'core') { Object.assign(S, { ex: d.ex, plans: d.plans, exo: d.exo }); SETS.forEach(a => { if (a in d) S[a] = d[a] ?? blank()[a]; }); }
    else if (k === 'body') { S.body = d.body; S.bw = d.bw; }
    else S.sessions = S.sessions.filter(s => s.demo || month(s.start) !== k).concat(d.sessions);
  }

  // Erstes Verbinden eines Geräts mit eigenen Daten: dieselbe Übung / derselbe Plan mit anderer Kennung wird erkannt
  function unify(R) {
    const c = R.core || {}, exMap = {}, planMap = {}, dayMap = {}, nm = x => String(x || '').trim().toLowerCase(), rex = c.ex || [], rpl = c.plans || [], ex = id => exMap[id] || id;
    S.ex = S.ex.filter(x => { const t = rex.find(y => y.id === x.id) || rex.find(y => nm(y.name) === nm(x.name) && (y.base || '') === (x.base || '')); if (t) exMap[x.id] = t.id; return !t || t.id === x.id; });
    S.ex.forEach(x => { if (x.base) x.base = ex(x.base); });
    const sig = (p, f) => JSON.stringify([nm(p.name), p.days.map(d => [nm(d.name), d.items.map(i => f(i.ex))])]);
    S.plans = S.plans.filter(p => {
      const t = rpl.find(q => q.id === p.id) || rpl.find(q => sig(q, x => x) === sig(p, ex));
      if (t && t.id !== p.id) { planMap[p.id] = t.id; p.days.forEach((d, i) => { const e = t.days[i]; if (e) dayMap[d.id] = e.id; }); }
      return !t || t.id === p.id;
    });
    S.plans.forEach(p => { p.days.forEach(d => d.items.forEach(i => { i.ex = ex(i.ex); })); if (rpl.some(q => q.id !== p.id && nm(q.name) === nm(p.name))) p.name += MARK; });
    const fix = s => { if (!s) return; s.items.forEach(i => { i.ex = ex(i.ex); if (i.from) i.from = ex(i.from); }); if (s.planId) { s.planId = planMap[s.planId] || s.planId; s.dayId = dayMap[s.dayId] || s.dayId; } };
    S.sessions.forEach(fix); fix(S.cur); S.plan = planMap[S.plan] || S.plan;
    S.exo = Object.fromEntries(Object.entries(S.exo).map(([k, v]) => [ex(k), v]));
  }

  // Doppelte Pläne vom zweiten Gerät: gleicher Name und gleiche Tage wird ein Plan, der vollständigere bleibt
  const MARK = ' (anderes Gerät)';
  function tidy() {
    let hit = false; const names = p => new Set(p.days.map(d => d.name.trim().toLowerCase())), size = p => p.days.reduce((a, d) => a + d.items.length, 0), inside = (a, b) => [...a].every(x => b.has(x));
    for (const x of S.plans.filter(p => p.name.endsWith(MARK))) {
      hit = true; x.name = x.name.slice(0, -MARK.length);
      const o = S.plans.find(p => p !== x && p.name === x.name && (inside(names(p), names(x)) || inside(names(x), names(p))));
      if (!o) { if (S.plans.some(p => p !== x && p.name === x.name)) x.name += ' 2'; continue; }
      const a = names(o), b = names(x), keep = a.size !== b.size ? (a.size > b.size ? o : x) : size(x) > size(o) ? x : o, drop = keep === o ? x : o;
      const day = Object.fromEntries(drop.days.map(d => [d.id, keep.days.find(k => k.name.trim().toLowerCase() === d.name.trim().toLowerCase())?.id || null]));
      [...S.sessions, S.cur].forEach(s => { if (s?.planId === drop.id) { s.planId = keep.id; s.dayId = day[s.dayId] || null; } });
      if (S.plan === drop.id) S.plan = keep.id; S.plans = S.plans.filter(p => p !== drop);
    }
    return hit;
  }

  // ---------- Abgleichen ----------
  async function run(full) {
    const g = gen, c = col; if (!c) return;
    let R = {}, keys;
    const L0 = localItems();
    if (!S.synced) full = true;
    if (full) { R = Object.fromEntries((await c.get()).docs.map(d => [d.id, clone(d.data())])); if (g !== gen) return; }
    else {
      keys = Object.keys({ ...L0, ...S.base }).filter(k => { const h = hashes(L0[k] || new Map()), b = S.base[k] || {}; return Object.keys({ ...h, ...b }).some(i => h[i] !== b[i]); });
      for (const k of keys) { const d = await c.doc(k).get(); if (g !== gen) return; if (d) R[k] = clone(d); }
    }
    let changed = false; const first = !S.synced, mine = S.plans.length || S.ex.length || S.cur || S.sessions.some(s => !s.demo);
    if (first && Object.keys(R).length) { if (mine) unify(R); else S.sessions = []; changed = true; }
    const L = localItems(), todo = [];
    for (const k of keys || Object.keys({ ...L, ...R, ...S.base })) {
      if (k === 'meta') continue;
      const A = L[k] || new Map(), B = docItems(k, R[k]), fresh = first && !mine;
      const { out, pullN, pushN } = merge(fresh && R[k] ? new Map() : A, B, fresh ? {} : S.base[k], first || (R[k]?.u || 0) > (S.u[k] || 0));
      if (pullN || (fresh && R[k])) { apply(k, out); changed = true; }
      S.base[k] = hashes(B);
      if (pushN || (!R[k] && out.size)) todo.push([k, out]);
    }
    const tidied = tidy(); S.synced = true; local(); if (changed || tidied) notify();
    if (todo.length) { S.mark = true; local(); } // bleibt gesetzt, bis auch die Marke geschrieben ist (App kann mittendrin geschlossen werden)
    for (const [k, out] of todo) {
      const now = Date.now(), d = clone(toDoc(k, out)), h = hashes(docItems(k, d));
      await c.doc(k).set({ ...d, u: now }); if (g !== gen) return;
      S.base[k] = h; S.u[k] = now; local();
    }
    if (full) seen = R.meta?.tag ?? null;
    if (S.mark) {
      // Hat inzwischen ein anderes Gerät etwas hochgeladen, dessen Marke nicht still überschreiben, sondern danach neu laden
      const other = (await c.doc('meta').get())?.tag ?? null; if (g !== gen) return;
      const miss = other !== seen, tag = Math.random().toString(36).slice(2);
      await c.doc('meta').set({ u: Date.now(), tag }); if (g !== gen) return;
      seen = tag; S.mark = false; local(); if (miss) setTimeout(() => sync(true), 0);
    }
    if (tidied) setTimeout(() => sync(false), 0);
  }
  // Immer nur ein Abgleich gleichzeitig; hängende Verbindungen brechen nach 20 s ab
  const limit = p => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('timeout')), 20000))]);
  function sync(full) {
    const job = chain.then(async () => {
      if (!col) return false; const g = gen;
      try { await limit(run(full)); if (g !== gen) return false; status = 'cloud'; why = ''; lastOk = Date.now(); clearTimeout(retry); return true; }
      catch (e) { if (g !== gen) return false; status = 'error'; why = String(e?.code || e?.message || e).slice(0, 120); clearTimeout(retry); retry = setTimeout(() => sync(true), 15000); return false; }
      finally { notify('status'); }
    });
    chain = job.catch(() => {}); return job;
  }
  const clean = () => { const L = localItems(); return Object.keys({ ...L, ...S.base }).every(k => k === 'meta' || JSON.stringify(Object.entries(hashes(L[k] || new Map())).sort()) === JSON.stringify(Object.entries(S.base[k] || {}).sort())); };
  // Kleine Marke abfragen: Nur wenn ein anderes Gerät etwas geändert hat, wird neu geladen
  async function peek() { if (!col || document.visibilityState !== 'visible') return; try { const m = await limit(col.doc('meta').get()); if (m && m.tag !== seen) await sync(true); } catch {} }

  // ---------- Lokal ----------
  function local() { try { localStorage.setItem(KEY, JSON.stringify(S)); localOk = true; } catch { localOk = false; } }
  function save(all) { local(); if (col) { clearTimeout(timer); timer = setTimeout(() => sync(false), all ? 0 : 900); } }
  let watching = false;
  function watch() {
    if (watching) return; watching = true;
    document.addEventListener('visibilitychange', () => { if (!col) return; if (document.visibilityState === 'hidden') { clearTimeout(timer); if (!clean()) sync(false); } else sync(true); });
    window.addEventListener('online', () => col && sync(true));
    window.addEventListener('focus', peek); // am PC: zurück ins Fenster geklickt
    setInterval(peek, 10000);
  }
  function start(c, onChange) { gen++; col = c; seen = null; chain = Promise.resolve(); notify = onChange; watch(); return sync(true); }
  const stop = () => { gen++; clearTimeout(timer); clearTimeout(retry); col = null; status = 'local'; chain = Promise.resolve(); };

  // Konto verbinden (cloud.js). Gehören die lokalen Daten zu einem anderen Konto, werden sie nicht vermischt.
  async function attach(c, uid, onChange) {
    if (S.account && S.account !== uid) S = blank();
    S.account = uid; local(); onChange(); await start(c, onChange);
  }
  async function connect(onChange) {
    if (!window.claude?.use) return;
    try {
      const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]), id = db && user && await user.id(); if (!id) return;
      const dir = db.collection('data/users/' + id), fresh = s => { if (s.metadata?.fromCache) throw new Error('cache'); return s; };
      await start({ get: async () => fresh(await dir.get()), doc: k => ({ get: async () => { const s = fresh(await dir.doc(k).get()); return s.exists ? s.data() : null; }, set: v => dir.doc(k).set(v) }) }, onChange);
    } catch {}
  }
  function load() {
    try { const j = JSON.parse(localStorage.getItem(KEY)); if (j?.v === 1) S = { ...blank(), ...j, base: j.base || {}, u: j.u || {} }; } catch { localOk = false; }
    return S;
  }
  return {
    load, save, connect, attach, get: () => S,
    async flush() { if (!col) return true; clearTimeout(timer); return await sync(false) && clean(); },
    detach() { stop(); S = blank(); local(); },                                            // Abmelden: Gerät leeren
    unlink() { stop(); Object.assign(S, { account: null, synced: false, base: {}, u: {} }); local(); }, // Konto gelöscht: Daten bleiben lokal
    pause() { gen++; clearTimeout(timer); const c = col; col = null; return () => { col = c; S.base = {}; sync(true); }; },
    last: () => lastOk ? new Date(lastOk).toLocaleTimeString(LOCALE, { hour: '2-digit', minute: '2-digit' }) : '–',
    sync: () => sync(true), why: () => status === 'error' ? why : '',
    // Was nach dem letzten Abgleich im Konto liegt: Anzahl der Trainings
    remote: () => Object.entries(S.base).reduce((n, [k, b]) => n + (k.startsWith('m-') ? Object.keys(b).length : 0), 0),
    replace(j) { const { base, u, synced, account } = S; S = { ...blank(), ...j, base, u, synced, account }; save(); },
    status: () => status === 'cloud' ? (S.account ? tr('Abgeglichen') : tr('Gespeichert, auch in deinem Claude-Konto.'))
      : status === 'error' ? tr('Nur auf diesem Gerät gespeichert. Der Abgleich wird wiederholt.')
      : localOk ? tr('Nur in diesem Browser gespeichert. Sichere ab und zu ein Backup.') : tr('Dieser Browser speichert nichts. Sichere vor dem Schließen ein Backup.')
  };
})();

/* Speicher: sofort lokal im Browser (localStorage), zusätzlich im Konto: Firebase (cloud.js)
   oder der private Bereich des Claude-Kontos, wenn die App als Claude-Artefakt läuft.
   Aufteilung: "core" = Übungen, Pläne, Einstellungen; "live" = laufendes Training; "m-JJJJ-MM" = Trainings eines Monats.
   Je Dokument gewinnt der neuere Stand. Beim allerersten Verbinden wird zusammengeführt. */
const Store = (() => {
  const KEY = 'workout.v1';
  const blank = () => ({ v: 1, ex: [], exo: {}, plans: [], plan: null, cur: null, rest: null, sound: true, disc: [20, 15, 10, 5, 2.5, 1.25], restDef: 90, sideDef: 'auto', sessions: [], u: {}, synced: false, account: null });
  let S = blank(), col = null, timer = 0, busy = false, last = {}, status = 'local', lastPull = 0, localOk = true, ready = false; // ready: Konto wurde gelesen, erst dann schreiben
  const month = ts => { const d = new Date(ts); return `m-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; };
  const CORE = ['ex', 'exo', 'plans', 'plan', 'sound', 'disc', 'restDef', 'sideDef'], LIVE = ['cur', 'rest'];
  const clone = x => JSON.parse(JSON.stringify(x));

  function docs() {
    const out = { core: {}, live: {} };
    CORE.forEach(k => { out.core[k] = S[k] ?? null; }); LIVE.forEach(k => { out.live[k] = S[k] ?? null; });
    Object.keys(S.u).forEach(k => { if (k !== 'core' && k !== 'live') out[k] = { sessions: [] }; });
    S.sessions.forEach(s => (out[month(s.start)] ||= { sessions: [] }).sessions.push(s));
    return out;
  }
  function local() {
    try { localStorage.setItem(KEY, JSON.stringify(S)); localOk = true; } catch { localOk = false; }
  }
  // what: 'core' oder 'all' (auch Trainings geändert)
  function save(what = 'core') {
    const now = Date.now(), d = docs();
    for (const k of what === 'core' ? ['core', 'live'] : Object.keys(d)) { const j = JSON.stringify(d[k]); if (last[k] !== j) { S.u[k] = now; last[k] = j; } }
    local();
    clearTimeout(timer); timer = setTimeout(push, 1200);
  }
  let sent = {}, changed_ = () => {}, lastOk = 0;
  async function push() {
    if (!col || !ready) return;
    if (busy) { clearTimeout(timer); timer = setTimeout(push, 1500); return; }
    busy = true;
    try {
      const d = docs();
      for (const k of Object.keys(d)) {
        const u = S.u[k] || 0;
        if (!u || sent[k] === u) continue;
        await col.doc(k).set(clone({ ...d[k], u }));
        sent[k] = u;
      }
      status = 'cloud'; lastOk = Date.now();
    } catch { status = 'error'; clearTimeout(timer); timer = setTimeout(push, 20000); }
    busy = false;
  }
  async function pull() {
    const snap = await col.get();
    if (snap.metadata?.fromCache) throw new Error('cache');
    let changed = false;
    const first = !S.synced, R = {}; snap.docs.forEach(d => { R[d.id] = clone(d.data()); });
    const mine = S.plans.length || S.ex.length || S.cur || S.sessions.some(s => !s.demo);
    if (first && !mine && Object.keys(R).length) S.sessions = []; // höchstens Beispieldaten
    if (first && mine && Object.keys(R).length) { mergeFirst(R); changed = true; }
    else for (const [k, r] of Object.entries(R)) {
      const ru = r.u || 0, lu = first ? 0 : S.u[k] || 0;
      if (ru === lu) { sent[k] = ru; continue; }
      if (ru < lu) continue;
      if (k === 'core' || k === 'live') (k === 'core' ? CORE : LIVE).forEach(c => { S[c] = r[c] ?? blank()[c]; });
      else S.sessions = S.sessions.filter(s => month(s.start) !== k).concat(r.sessions || []);
      S.u[k] = ru; sent[k] = ru; changed = true;
    }
    S.synced = ready = true; lastPull = lastOk = Date.now(); status = 'cloud';
    Object.entries(docs()).forEach(([k, d]) => { last[k] = JSON.stringify(d); });
    local(); push();
    return changed;
  }
  // Erstes Verbinden eines Geräts, das schon eigene Daten hat: Doppeltes erkennen, Rest zusammenlegen
  function mergeFirst(R) {
    const c = R.core || {}, exMap = {}, planMap = {}, dayMap = {}, nm = x => String(x || '').trim().toLowerCase();
    const rex = c.ex || [], rpl = c.plans || [], ex = id => exMap[id] || id;
    const addEx = S.ex.filter(x => { const t = rex.find(y => y.id === x.id) || rex.find(y => nm(y.name) === nm(x.name) && (y.base || '') === (x.base || '')); if (t) exMap[x.id] = t.id; return !t; });
    addEx.forEach(x => { if (x.base) x.base = ex(x.base); });
    const sig = (p, f) => JSON.stringify([nm(p.name), p.days.map(d => [nm(d.name), d.items.map(i => f(i.ex))])]);
    const addPl = S.plans.filter(p => {
      const t = rpl.find(q => q.id === p.id) || rpl.find(q => sig(q, x => x) === sig(p, ex));
      if (t) { planMap[p.id] = t.id; p.days.forEach((d, i) => { const e = t.days.find(y => y.id === d.id) || t.days[i]; if (e) dayMap[d.id] = e.id; }); }
      return !t;
    });
    addPl.forEach(p => { p.days.forEach(d => d.items.forEach(i => { i.ex = ex(i.ex); })); if (rpl.some(q => nm(q.name) === nm(p.name))) p.name += ' (anderes Gerät)'; });
    const fix = s => { if (!s) return s; s.items.forEach(i => { i.ex = ex(i.ex); if (i.from) i.from = ex(i.from); }); if (s.planId) { s.planId = planMap[s.planId] || s.planId; s.dayId = dayMap[s.dayId] || s.dayId; } return s; };
    const exo = {}; Object.entries(S.exo).forEach(([k, v]) => { exo[ex(k)] = v; });
    const byId = new Map(Object.entries(R).filter(([k]) => k.startsWith('m-')).flatMap(([, d]) => d.sessions || []).map(s => [s.id, s]));
    S.sessions.filter(s => !s.demo).map(fix).forEach(s => { const o = byId.get(s.id); if (!o || (s.ed && !o.ed)) byId.set(s.id, s); });
    const plan = c.plan || planMap[S.plan] || S.plan, cur = fix(S.cur) || R.live?.cur || null, rest = S.cur ? S.rest : R.live?.rest || null;
    ['sound', 'disc', 'restDef', 'sideDef'].forEach(k => { if (c[k] != null) S[k] = c[k]; });
    Object.assign(S, { ex: [...rex, ...addEx], plans: [...rpl, ...addPl], exo: { ...exo, ...c.exo }, plan, cur, rest, sessions: [...byId.values()] });
    const now = Date.now(); Object.keys({ ...R, ...docs() }).forEach(k => { S.u[k] = now; });
  }
  async function trypull() { try { if (await pull()) changed_(); return true; } catch { status = 'error'; return false; } }
  // Konto verbinden (cloud.js). Gehören die lokalen Daten zu einem anderen Konto, werden sie nicht vermischt.
  async function attach(c, uid, onChange) {
    if (S.account && S.account !== uid) S = blank();
    S.account = uid; col = c; ready = false; sent = {}; changed_ = onChange;
    if (!S.u.core) { const d = docs(); Object.keys(d).forEach(k => { if (k === 'core' || d[k].cur || d[k].sessions?.length) S.u[k] = Date.now(); }); }
    local(); onChange();
    if (!await trypull()) { const again = setInterval(async () => { if (!col || ready || await trypull()) { clearInterval(again); changed_(); } }, 15000); }
    watch();
  }
  let watching = false;
  function watch() {
    if (watching) return; watching = true;
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') { clearTimeout(timer); push(); }
      else if (col && Date.now() - lastPull > 2e4) trypull();
    });
  }
  async function flush() {
    if (!col) return true;
    for (let i = 0; busy && i < 40; i++) await new Promise(r => setTimeout(r, 100));
    await push(); return ready && Object.entries(S.u).every(([k, u]) => !u || sent[k] === u);
  }
  const off = () => { clearTimeout(timer); col = null; ready = false; sent = {}; status = 'local'; };
  let held = null;

  async function connect(onChange) {
    if (!window.claude?.use) return;
    try {
      const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]);
      const id = db && user && await user.id();
      if (!id) return;
      col = db.collection('data/users/' + id);
      changed_ = onChange;
      if (await pull()) onChange();
    } catch { if (col) { status = 'error'; setTimeout(trypull, 15000); } }
    watch();
  }
  function load() {
    try { const j = JSON.parse(localStorage.getItem(KEY)); if (j?.v === 1) S = { ...blank(), ...j }; if (S.cur && !S.u.live) S.u.live = Date.now(); } catch { localOk = false; }
    Object.entries(docs()).forEach(([k, d]) => { last[k] = JSON.stringify(d); });
    return S;
  }
  return {
    load, save, connect, attach, flush, get: () => S,
    detach() { off(); S = blank(); last = {}; local(); },                     // Abmelden: Gerät leeren
    unlink() { off(); S.account = null; S.synced = false; S.u = {}; last = {}; save('all'); }, // Konto gelöscht: Daten bleiben lokal
    pause() { held = col; off(); }, resume() { col = held; ready = true; save('all'); },
    sync: () => col ? trypull() : Promise.resolve(false),
    replace(j) { const keep = { u: S.u, synced: S.synced, account: S.account }; S = { ...blank(), ...j, ...keep }; save('all'); },
    state: () => status,
    status: () => status === 'cloud' ? (S.account ? `Abgeglichen um ${new Date(lastOk).toLocaleTimeString('de-AT', { hour: '2-digit', minute: '2-digit' })}.` : 'Gespeichert auf diesem Gerät und privat in deinem Claude-Konto.')
      : status === 'error' ? 'Auf diesem Gerät gespeichert. Der Abgleich klappt gerade nicht und wird wiederholt.'
      : localOk ? 'Nur in diesem Browser gespeichert. Sichere regelmäßig ein Backup.' : 'Dieser Browser speichert nichts dauerhaft. Sichere vor dem Schließen ein Backup.'
  };
})();

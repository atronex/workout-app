/* Speicher: sofort lokal im Browser (localStorage), zusätzlich im privaten Bereich
   des Claude-Kontos, wenn die App als Claude-Artefakt läuft.
   Aufteilung: "core" = Übungen, Pläne, laufendes Training; "m-JJJJ-MM" = Trainings eines Monats. */
const Store = (() => {
  const KEY = 'workout.v1';
  const blank = () => ({ v: 1, ex: [], exo: {}, plans: [], plan: null, cur: null, rest: null, sound: true, sessions: [], u: {}, synced: false });
  let S = blank(), col = null, timer = 0, busy = false, last = {}, status = 'local', lastPull = 0, localOk = true, ready = false; // ready: Konto wurde gelesen, erst dann schreiben
  const month = ts => { const d = new Date(ts); return `m-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; };
  const CORE = ['ex', 'exo', 'plans', 'plan', 'cur', 'rest', 'sound'];
  const clone = x => JSON.parse(JSON.stringify(x));

  function docs() {
    const out = { core: {} };
    CORE.forEach(k => { out.core[k] = S[k] ?? null; });
    Object.keys(S.u).forEach(k => { if (k !== 'core') out[k] = { sessions: [] }; });
    S.sessions.forEach(s => (out[month(s.start)] ||= { sessions: [] }).sessions.push(s));
    return out;
  }
  function local() {
    try { localStorage.setItem(KEY, JSON.stringify(S)); localOk = true; } catch { localOk = false; }
  }
  // what: 'core' oder 'all' (auch Trainings geändert)
  function save(what = 'core') {
    const now = Date.now();
    if (what === 'core') S.u.core = now;
    else for (const [k, d] of Object.entries(docs())) {
      const j = JSON.stringify(d);
      if (last[k] !== j) { S.u[k] = now; last[k] = j; }
    }
    if (what !== 'core') S.u.core = now;
    local();
    clearTimeout(timer); timer = setTimeout(push, 1200);
  }
  const sent = {};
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
      status = 'cloud';
    } catch { status = 'error'; clearTimeout(timer); timer = setTimeout(push, 20000); }
    busy = false;
  }
  async function pull() {
    const snap = await col.get();
    if (snap.metadata?.fromCache) throw new Error('cache');
    let changed = false;
    const first = !S.synced;
    for (const ds of snap.docs) {
      const r = clone(ds.data()), k = ds.id, ru = r.u || 0, lu = S.u[k] || 0;
      if (ru === lu) { sent[k] = ru; continue; }
      if (k === 'core') {
        if (first && lu) { // dieses Gerät war noch nie verbunden: zusammenführen statt ersetzen
          const add = (a, b) => [...(a || []), ...(b || []).filter(x => !(a || []).some(y => y.id === x.id))];
          S.ex = add(r.ex, S.ex); S.plans = add(r.plans, S.plans); S.exo = { ...S.exo, ...r.exo };
          S.plan = r.plan || S.plan; S.cur = S.cur || r.cur; S.u.core = Date.now(); changed = true;
        } else if (ru > lu) { CORE.forEach(c => { S[c] = r[c] ?? blank()[c]; }); S.u.core = ru; sent.core = ru; changed = true; }
      } else if (first && lu) {
        const have = new Set(S.sessions.map(s => s.id));
        S.sessions.push(...(r.sessions || []).filter(s => !have.has(s.id))); S.u[k] = Date.now(); changed = true;
      } else if (ru > lu) {
        S.sessions = S.sessions.filter(s => month(s.start) !== k).concat(r.sessions || []); S.u[k] = ru; sent[k] = ru; changed = true;
      }
    }
    S.synced = ready = true; lastPull = Date.now(); status = 'cloud';
    Object.entries(docs()).forEach(([k, d]) => { last[k] = JSON.stringify(d); });
    local(); push();
    return changed;
  }
  async function connect(onChange) {
    if (!window.claude?.use) return;
    try {
      const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]);
      const id = db && user && await user.id();
      if (!id) return;
      col = db.collection('data/users/' + id);
      if (await pull()) onChange();
    } catch { if (col) { status = 'error'; setTimeout(() => pull().then(c => c && onChange(), () => {}), 15000); } }
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') { clearTimeout(timer); push(); }
      else if (Date.now() - lastPull > 6e4) pull().then(c => c && onChange(), () => {});
    });
  }
  function load() {
    try { const j = JSON.parse(localStorage.getItem(KEY)); if (j?.v === 1) S = { ...blank(), ...j }; } catch { localOk = false; }
    Object.entries(docs()).forEach(([k, d]) => { last[k] = JSON.stringify(d); });
    return S;
  }
  return {
    load, save, connect, get: () => S,
    replace(j) { const keep = { u: S.u, synced: S.synced }; S = { ...blank(), ...j, ...keep }; save('all'); },
    status: () => status === 'cloud' ? 'Gespeichert auf diesem Gerät und privat in deinem Claude-Konto.'
      : status === 'error' ? 'Auf diesem Gerät gespeichert. Die Sicherung ins Claude-Konto klappt gerade nicht und wird wiederholt.'
      : localOk ? 'Nur in diesem Browser gespeichert. Sichere regelmäßig ein Backup.' : 'Dieser Browser speichert nichts dauerhaft. Sichere vor dem Schließen ein Backup.'
  };
})();

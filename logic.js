/* Reine Rechenlogik ohne Oberfläche. Läuft im Browser und in Node (Tests),
   und lässt sich später unverändert in eine native App übernehmen. */
(function (root) {
  const DAY = 864e5;

  // ---------- Hilfen ----------
  const roundTo = (x, step) => Math.round(Math.round(x / step) * step * 1000) / 1000;
  const working = sets => sets.filter(s => s.done !== false && s.t !== 'w' && s.r > 0);
  const e1rm = (w, r) => (!w || !r || r > 15 ? 0 : r === 1 ? w : w * (1 + r / 30));

  // Häufigstes Gewicht; bei Gleichstand das höhere
  function mainWeight(sets) {
    const n = new Map();
    sets.forEach(s => n.set(s.w || 0, (n.get(s.w || 0) || 0) + 1));
    return [...n].sort((a, b) => b[1] - a[1] || b[0] - a[0])[0]?.[0] ?? 0;
  }

  // Alle abgeschlossenen Einheiten einer Übung, neueste zuerst
  function historyOf(sessions, exId, beforeTs = Infinity) {
    const out = [];
    for (const s of sessions) {
      if (!s.end || s.start >= beforeTs) continue;
      const sets = s.items.filter(i => i.ex === exId).flatMap(i => working(i.sets));
      if (sets.length) out.push({ id: s.id, ts: s.start, sets });
    }
    return out.sort((a, b) => b.ts - a.ts);
  }

  // ---------- Gewichtsvorschlag ----------
  // scheme: {sets, min, max}; ex: {step, rule, equip}
  // Ergebnis: {sets:[{w,r}], why, move:'up'|'hold'|'down'|'new'}
  function suggest(ex, scheme, hist) {
    const n = scheme.sets, step = ex.step || 2.5;
    const fill = (w, r) => Array.from({ length: n }, (_, i) => ({ w, r: typeof r === 'function' ? r(i) : r }));
    const kg = x => String(x).replace('.', ',') + ' kg';
    if (!hist.length) {
      return { sets: fill(ex.equip === 'bw' ? 0 : null, scheme.min), move: 'new', why: 'Noch keine Werte. Starte mit einem Gewicht, das du sauber schaffst.' };
    }
    const last = hist[0].sets, W = mainWeight(last), at = last.filter(s => (s.w || 0) >= W);
    const reps = at.map(s => s.r), list = last.map(s => s.r).join('/');

    if (ex.rule === 'hold') {
      return { sets: Array.from({ length: n }, (_, i) => { const s = last[Math.min(i, last.length - 1)]; return { w: s.w || 0, r: s.r }; }), move: 'hold', why: 'Werte vom letzten Mal, ohne automatische Steigerung.' };
    }

    const goal = ex.rule === 'linear' ? scheme.min : scheme.max;
    const enough = at.length >= n && reps.slice(0, n).every(r => r >= goal);
    if (enough) {
      if (ex.equip === 'bw' && W === 0) {
        return { sets: fill(0, i => (reps[i] || goal) + 1), move: 'up', why: `Letztes Mal ${list}, Obergrenze erreicht. Eine Wiederholung mehr oder Zusatzgewicht.` };
      }
      return { sets: fill(roundTo(W + step, 0.25), scheme.min), move: 'up', why: `Letztes Mal ${list} mit ${kg(W)} geschafft. Heute ${kg(step)} mehr.` };
    }

    // Zweimal hintereinander mit demselben Gewicht unter der Untergrenze → 10 % leichter
    const failed = h => h && mainWeight(h.sets) === W && h.sets.filter(s => (s.w || 0) >= W && s.r < scheme.min).length * 2 >= Math.min(n, h.sets.length);
    if (W > 0 && failed(hist[0]) && failed(hist[1])) {
      const lighter = Math.min(W - step, roundTo(W * 0.9, step));
      if (lighter > 0) return { sets: fill(lighter, scheme.min), move: 'down', why: `Zweimal unter ${scheme.min} Wiederholungen mit ${kg(W)}. Heute 10 % leichter neu aufbauen.` };
    }

    let bumped = false;
    const sets = fill(W, i => {
      const r = Math.max(scheme.min, reps[i] ?? reps[reps.length - 1] ?? scheme.min);
      if (!bumped && r < goal && (reps[i] ?? 0) >= scheme.min) { bumped = true; return r + 1; }
      return Math.min(r, Math.max(goal, scheme.min));
    });
    const why = reps.some(r => r < scheme.min)
      ? `Letztes Mal ${list}. Gewicht halten, bis überall ${scheme.min} stehen.`
      : at.length < n ? `Letztes Mal nur ${at.length} von ${n} Sätzen mit ${kg(W)}. Gewicht halten.`
      : `Letztes Mal ${list}. Heute eine Wiederholung mehr, ab ${n}×${goal} steigt das Gewicht.`;
    return { sets, move: 'hold', why };
  }

  function warmups(w, ex) {
    if (!w) return [];
    const floor = ex.equip === 'bb' ? (ex.bar ?? 20) : 0, seen = new Set();
    return [[0.5, 8], [0.75, 4]].map(([f, r]) => ({ w: Math.max(floor, roundTo(w * f, ex.step || 2.5)), r }))
      .filter(s => s.w > 0 && s.w < w && !seen.has(s.w) && seen.add(s.w));
  }

  // Scheiben pro Seite, größte zuerst. rest = nicht ladbarer Anteil pro Seite
  function plates(total, bar = 20, avail = [25, 20, 15, 10, 5, 2.5, 1.25]) {
    let side = (total - bar) / 2; const out = [];
    if (side < 0) return { out, rest: side };
    for (const p of avail) while (side >= p - 1e-6) { out.push(p); side -= p; }
    return { out, rest: Math.round(side * 1000) / 1000 };
  }

  // ---------- Auswertung ----------
  function trend(sessions, exId, metric) {
    return historyOf(sessions, exId).reverse().map(h => ({
      ts: h.ts,
      v: metric === 'reps' ? Math.max(...h.sets.map(s => s.r))
        : metric === 'vol' ? h.sets.reduce((a, s) => a + (s.w || 0) * s.r, 0)
        : metric === 'top' ? Math.max(...h.sets.map(s => s.w || 0))
        : Math.max(...h.sets.map(s => e1rm(s.w, s.r)))
    })).filter(p => p.v > 0);
  }

  function bests(sessions, exId) {
    let w = null, e = null, r = null;
    for (const h of historyOf(sessions, exId)) for (const s of h.sets) {
      const x = { w: s.w || 0, r: s.r, ts: h.ts, e: e1rm(s.w, s.r) };
      if (!w || x.w > w.w || (x.w === w.w && x.r > w.r)) w = x;
      if (x.e && (!e || x.e > e.e)) e = x;
      if (!r || x.r > r.r || (x.r === r.r && x.w > r.w)) r = x;
    }
    return { w, e, r };
  }

  function weekStart(ts) {
    const d = new Date(ts); d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - (d.getDay() + 6) % 7);
    return d.getTime();
  }

  // Arbeitssätze je Muskel: Hauptmuskel 1, Hilfsmuskel 0,5
  function muscleSets(sessions, exById, from, to) {
    const m = {};
    for (const s of sessions) {
      if (!s.end || s.start < from || s.start >= to) continue;
      for (const it of s.items) {
        const ex = exById(it.ex); if (!ex) continue;
        const n = working(it.sets).length;
        m[ex.muscle] = (m[ex.muscle] || 0) + n;
        (ex.sec || []).forEach(x => { m[x] = (m[x] || 0) + n / 2; });
      }
    }
    return m;
  }

  // ---------- CSV-Import ----------
  function parseCSV(text) {
    text = text.replace(/^\uFEFF/, '');
    const head = text.slice(0, text.indexOf('\n') + 1 || undefined);
    const count = c => head.split(c).length;
    const sep = [',', ';', '\t'].sort((a, b) => count(b) - count(a))[0];
    const rows = []; let row = [], cell = '', q = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
      else if (c === '"') q = true;
      else if (c === sep) { row.push(cell); cell = ''; }
      else if (c === '\n') { row.push(cell.replace(/\r$/, '')); rows.push(row); row = []; cell = ''; }
      else cell += c;
    }
    if (cell || row.length) { row.push(cell.replace(/\r$/, '')); rows.push(row); }
    return rows.filter(r => r.some(x => x.trim()));
  }

  const norm = s => String(s).toLowerCase().replace(/[^a-z0-9äöüß]+/g, ' ').trim();
  const nameKey = s => [...new Set(norm(s).split(' ').filter(Boolean))].sort().join(' ');

  const COLS = {
    date: ['start time', 'date', 'workout date', 'datum', 'completed at', 'performed at', 'day'],
    end: ['end time'],
    title: ['title', 'workout name', 'workout', 'workout title', 'training', 'name'],
    ex: ['exercise title', 'exercise name', 'exercise', 'übung'],
    w: ['weight kg', 'weight lbs', 'weight lb', 'weight', 'load', 'gewicht', 'set weight'],
    r: ['reps', 'repetitions', 'rep', 'wiederholungen', 'set reps'],
    t: ['set type', 'set order', 'type'],
    unit: ['weight unit', 'unit']
  };
  function guessCols(header) {
    const h = header.map(norm), used = new Set(), out = {};
    for (const k of ['ex', 'date', 'end', 'title', 'unit', 'w', 'r', 't']) {
      out[k] = -1;
      for (const name of COLS[k]) {
        let i = h.findIndex((x, j) => x === name && !used.has(j));
        if (i < 0 && name.length > 4) i = h.findIndex((x, j) => x.startsWith(name + ' ') && !used.has(j));
        if (i >= 0) { out[k] = i; used.add(i); break; }
      }
    }
    return out;
  }

  const MON = { jan: 0, feb: 1, mar: 2, mär: 2, apr: 3, may: 4, mai: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, okt: 9, nov: 10, dec: 11, dez: 11 };
  function dateParser(samples) {
    const sl = samples.map(s => /^(\d{1,2})\/(\d{1,2})\/\d{2,4}/.exec(s.trim())).filter(Boolean);
    const dayFirst = sl.some(m => +m[1] > 12);
    return str => {
      const s = str.trim(); let m, y, mo, d;
      const tm = /(\d{1,2}):(\d{2})(?::(\d{2}))?\s*([ap]m)?/i.exec(s);
      let H = tm ? +tm[1] : 12; const M = tm ? +tm[2] : 0, S = tm ? +(tm[3] || 0) : 0;
      if (tm?.[4]) H = H % 12 + (/p/i.test(tm[4]) ? 12 : 0);
      if ((m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s))) {
        if (/T.*(Z|[+-]\d{2}:?\d{2})$/.test(s)) { const t = Date.parse(s); return isNaN(t) ? null : t; }
        [y, mo, d] = [+m[1], m[2] - 1, +m[3]];
      }
      else if ((m = /^(\d{1,2})\.(\d{1,2})\.(\d{2,4})/.exec(s))) [d, mo, y] = [+m[1], m[2] - 1, +m[3]];
      else if ((m = /^(\d{1,2})\/(\d{1,2})\/(\d{2,4})/.exec(s))) [d, mo, y] = dayFirst ? [+m[1], m[2] - 1, +m[3]] : [+m[2], m[1] - 1, +m[3]];
      else if ((m = /^(\d{1,2})\.?\s+([a-zä]{3})[a-zä]*\.?,?\s+(\d{4})/i.exec(s))) [d, mo, y] = [+m[1], MON[m[2].toLowerCase()], +m[3]];
      else if ((m = /([a-zä]{3})[a-zä]*\.?\s+(\d{1,2}),?\s+(\d{4})/i.exec(s))) [d, mo, y] = [+m[2], MON[m[1].toLowerCase()], +m[3]];
      else return null;
      if (y < 100) y += 2000;
      const t = new Date(y, mo, d, H, M, S).getTime();
      return isNaN(t) || mo > 11 || mo < 0 ? null : t;
    };
  }
  const num = s => { const x = parseFloat(String(s ?? '').trim().replace(',', '.')); return isNaN(x) ? null : x; };
  const hash = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = (h * 33 ^ s.charCodeAt(i)) >>> 0; return h.toString(36); };

  // rows ohne Kopfzeile → {sessions:[{id,start,end,name,items:[{name,sets}]}], names:Map, skipped}
  function buildImport(rows, cols, unit) {
    const get = (r, k) => cols[k] >= 0 ? (r[cols[k]] ?? '').trim() : '';
    const parse = dateParser(rows.map(r => get(r, 'date')));
    const by = new Map(), names = new Map(); let skipped = 0, nsets = 0;
    for (const row of rows) {
      const ts = parse(get(row, 'date')), name = get(row, 'ex'), r = num(get(row, 'r'));
      if (ts == null || !name || !(r > 0)) { skipped++; continue; }
      const u = get(row, 'unit').toLowerCase() || unit;
      let w = num(get(row, 'w')) || 0;
      if (u.startsWith('lb')) w = Math.round(w * 0.45359237 * 100) / 100;
      const title = get(row, 'title') || 'Training', key = ts + '|' + title;
      if (!by.has(key)) {
        const e = parse(get(row, 'end') || '');
        by.set(key, { id: 'i' + hash(key), start: ts, end: e && e > ts ? e : ts + 36e5, name: title, src: 'csv', items: [] });
      }
      const s = by.get(key); let it = s.items.find(i => i.name === name);
      if (!it) s.items.push(it = { name, sets: [] });
      it.sets.push({ w, r: Math.round(r), t: /^w/i.test(get(row, 't')) ? 'w' : 'n' });
      names.set(name, (names.get(name) || 0) + 1); nsets++;
    }
    return { sessions: [...by.values()].sort((a, b) => a.start - b.start), names, skipped, nsets };
  }

  const api = { DAY, roundTo, working, e1rm, mainWeight, historyOf, suggest, warmups, plates, trend, bests, weekStart, muscleSets, parseCSV, guessCols, dateParser, buildImport, nameKey, norm, hash };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Logic = api;
})(typeof self !== 'undefined' ? self : this);

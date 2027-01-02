/* Reine Rechenlogik ohne Oberfläche. Läuft im Browser und in Node (Tests),
   und lässt sich später unverändert in eine native App übernehmen. */
(function (root) {
  const DAY = 864e5, tr = root.tr || (x => x);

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
  // api.factor(exId, item): rechnet Gewichte in die gewählte Zählweise um (pro Seite oder gesamt)
  function historyOf(sessions, exId, beforeTs = Infinity) {
    const out = [];
    for (const s of sessions) {
      if (!s.end || s.start >= beforeTs) continue;
      const sets = s.items.filter(i => i.ex === exId).flatMap(i => { const f = api.factor(exId, i), w = working(i.sets); return f === 1 ? w : w.map(x => ({ ...x, w: Math.round((x.w || 0) * f * 1000) / 1000 })); });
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
      return { sets: fill(ex.equip === 'bw' ? 0 : null, scheme.min), move: 'new', why: tr('Starte mit einem Gewicht, das du sauber schaffst.') };
    }
    const last = hist[0].sets, W = mainWeight(last), at = last.filter(s => (s.w || 0) >= W);
    const reps = at.map(s => s.r);

    if (ex.rule === 'hold') {
      return { sets: Array.from({ length: n }, (_, i) => { const s = last[Math.min(i, last.length - 1)]; return { w: s.w || 0, r: s.r }; }), move: 'hold', why: tr('Wie letztes Mal') };
    }

    const goal = ex.rule === 'linear' ? scheme.min : scheme.max;
    if (isRamp(last)) return suggestRamp(ex, scheme, hist, goal, kg);
    const enough = at.length >= n && reps.slice(0, n).every(r => r >= goal);
    if (enough) {
      if (ex.equip === 'bw' && W === 0) {
        return { sets: fill(0, i => (reps[i] || goal) + 1), move: 'up', why: tr('Heute eine Wiederholung mehr') };
      }
      return { sets: fill(roundTo(W + step, 0.25), scheme.min), move: 'up', why: `${tr('Geschafft! Heute')} ${kg(step)} ${tr('mehr')}` };
    }

    // Zweimal hintereinander mit demselben Gewicht unter der Untergrenze → 10 % leichter
    const failed = h => h && mainWeight(h.sets) === W && h.sets.filter(s => (s.w || 0) >= W && s.r < scheme.min).length * 2 >= Math.min(n, h.sets.length);
    if (W > 0 && failed(hist[0]) && failed(hist[1])) {
      const lighter = Math.min(W - step, roundTo(W * 0.9, step));
      if (lighter > 0) return { sets: fill(lighter, scheme.min), move: 'down', why: tr('Zweimal zu schwer, heute 10 % leichter') };
    }

    let bumped = false;
    const sets = fill(W, i => {
      const r = Math.max(scheme.min, reps[i] ?? reps[reps.length - 1] ?? scheme.min);
      if (!bumped && r < goal && (reps[i] ?? 0) >= scheme.min) { bumped = true; return r + 1; }
      return Math.min(r, Math.max(goal, scheme.min));
    });
    const why = reps.some(r => r < scheme.min)
      ? `${tr('Gleiches Gewicht, Ziel')} ${scheme.min} ${tr('Wiederholungen')}`
      : at.length < n ? `${tr('Heute alle')} ${n} ${tr('Sätze mit')} ${kg(W)}`
      : tr('Heute eine Wiederholung mehr');
    return { sets, move: 'hold', why };
  }

  // Ansteigende Sätze (z. B. 20, 40, 50 kg): Aufbausätze bleiben, gesteigert wird nur der Topsatz
  const isRamp = sets => sets.length > 1 && (sets[0].w || 0) < Math.max(...sets.map(s => s.w || 0));
  function suggestRamp(ex, scheme, hist, goal, kg) {
    const n = scheme.sets, step = ex.step || 2.5, top = s => Math.max(...s.map(x => x.w || 0)), last = hist[0].sets, W = top(last);
    let p = last.slice(-n).map(s => ({ w: s.w || 0, r: s.r }));
    while (p.length < n) p.push({ ...p[p.length - 1] });
    const reps = sets => sets.filter(s => (s.w || 0) === top(sets)).map(s => s.r), R = reps(last);
    const set = (w, f) => p.map(s => s.w === W ? { w, r: f(s.r) } : { w: Math.min(s.w, w), r: s.r });
    if (R.every(r => r >= goal)) return { sets: set(roundTo(W + step, 0.25), () => scheme.min), move: 'up', why: `${tr('Geschafft! Heute')} ${kg(step)} ${tr('mehr im schwersten Satz')}` };
    const low = h => h && top(h.sets) === W && reps(h.sets).every(r => r < scheme.min);
    if (low(hist[0]) && low(hist[1])) {
      const l = Math.min(W - step, roundTo(W * 0.9, step));
      if (l > 0) return { sets: set(l, () => scheme.min), move: 'down', why: tr('Zweimal zu schwer, heute 10 % leichter') };
    }
    if (R.some(r => r < scheme.min)) return { sets: set(W, r => Math.max(r, scheme.min)), move: 'hold', why: `${tr('Gleiches Gewicht, Ziel')} ${scheme.min} ${tr('Wiederholungen im schwersten Satz')}` };
    let up = false;
    return { sets: set(W, r => (!up && r < goal ? (up = true, r + 1) : r)), move: 'hold', why: tr('Heute 1 Wdh. mehr im schwersten Satz') };
  }

  // ---------- Plan aus wiederkehrenden Trainings ableiten ----------
  // Je Trainingsname die letzte Einheit; Wiederholungsbereich aus den letzten Topsätzen
  function derivePlan(sessions, exById) {
    const real = sessions.filter(s => s.end && !s.demo && s.items.length), latest = Math.max(0, ...real.map(s => s.start)), by = new Map();
    real.forEach(s => { if (!by.has(s.name)) by.set(s.name, []); by.get(s.name).push(s); });
    const days = [];
    for (const [name, list] of by) {
      list.sort((a, b) => b.start - a.start);
      if (list.length < 2 || latest - list[0].start > 42 * DAY) continue;
      // Reihenfolge: Wochentag im Namen ("push / thursday"), sonst der mittlere Trainingstag
      const named = [/\b(mon|monday|montag|mo)\b/i, /\b(tue|tuesday|dienstag|di)\b/i, /\b(wed|wednesday|mittwoch|mi)\b/i, /\b(thu|thursday|donnerstag|do)\b/i, /\b(fri|friday|freitag|fr)\b/i, /\b(sat|saturday|samstag|sa)\b/i, /\b(sun|sunday|sonntag|so)\b/i].findIndex(x => x.test(name));
      const wd = named >= 0 ? named : list.reduce((a, s) => a + (new Date(s.start).getDay() + 6) % 7, 0) / list.length;
      days.push({ name, wd, last: list[0].start, items: list[0].items.filter(i => exById(i.ex)).map(i => {
        const e = exById(i.ex), w = working(i.sets).length || i.sets.length;
        const r = historyOf(sessions, i.ex).slice(0, 6).flatMap(h => { const t = Math.max(...h.sets.map(s => s.w || 0)); return h.sets.filter(s => (s.w || 0) === t).map(s => s.r); }).sort((a, b) => a - b);
        // übliche Bereiche rund um den Median der Topsätze
        const med = r[r.length >> 1] || 10, [lo, hi] = med < 6 ? [4, 6] : med < 8 ? [6, 8] : med < 10 ? [8, 10] : med < 12 ? [10, 12] : [12, 15];
        return { ex: i.ex, sets: w, min: lo, max: hi, rest: e.sec && e.sec.length ? 120 : 90 };
      }) });
    }
    return days.sort((a, b) => a.wd - b.wd || a.last - b.last);
  }

  function warmups(w, ex) {
    if (!w) return [];
    const floor = ex.equip === 'bb' ? (ex.bar ?? 20) : 0, seen = new Set();
    return [[0.5, 8], [0.75, 4]].map(([f, r]) => ({ w: Math.max(floor, roundTo(w * f, ex.step || 2.5)), r }))
      .filter(s => s.w > 0 && s.w < w && !seen.has(s.w) && seen.add(s.w));
  }

  // Scheiben pro Seite, größte zuerst. rest = nicht ladbarer Anteil pro Seite
  function plates(total, bar = 20, avail = [20, 15, 10, 5, 2.5, 1.25]) {
    let side = (total - bar) / 2; const out = [];
    if (side < 0) return { out, rest: side };
    for (const p of [...avail].sort((a, b) => b - a)) while (side >= p - 1e-6) { out.push(p); side -= p; }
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
    dist: ['distance km', 'distance miles', 'distance', 'distanz'],
    sec: ['duration seconds', 'duration', 'time', 'dauer'],
    kcal: ['calories', 'kalorien'],
    w: ['weight kg', 'weight lbs', 'weight lb', 'weight', 'load', 'gewicht', 'set weight'],
    r: ['reps', 'repetitions', 'rep', 'wiederholungen', 'set reps'],
    t: ['set type', 'set order', 'type'],
    unit: ['weight unit', 'unit']
  };
  function guessCols(header) {
    const h = header.map(norm), used = new Set(), out = {};
    for (const k of ['ex', 'date', 'end', 'title', 'unit', 'w', 'r', 't', 'dist', 'sec', 'kcal']) {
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

  // Einheit erkennen: in welcher Lesart ergeben die Gewichte glatte Kilowerte?
  // Caliber exportiert Pfund, ohne es anzugeben (44.0925 = 20 kg).
  const KG = 0.45359237;
  function guessUnit(rows, cols, header) {
    const u = String(header[cols.w] || '') + ' ' + (cols.unit >= 0 ? rows[0]?.[cols.unit] || '' : '');
    if (/lb/i.test(u)) return 'lbs';
    if (/kg/i.test(u)) return 'kg';
    const ws = rows.map(r => num(r[cols.w])).filter(w => w > 0), neat = k => ws.filter(w => Math.abs(w * k * 4 - Math.round(w * k * 4)) < 0.02).length / (ws.length || 1);
    return neat(KG) > 0.8 && neat(1) < 0.5 ? 'lbs' : 'kg';
  }
  const toKg = w => { const x = w * KG, q = Math.round(x * 4) / 4; return Math.abs(x - q) < 0.005 ? q : Math.round(x * 100) / 100; };

  // Ausdauer-Export (Datum, Titel, Distanz, Zeit, Kalorien)
  function buildCardio(rows, cols, unit) {
    const get = (r, k) => cols[k] >= 0 ? (r[cols[k]] ?? '').trim() : '', parse = dateParser(rows.map(r => get(r, 'date'))), out = []; let skipped = 0;
    for (const r of rows) {
      const ts = parse(get(r, 'date')), sec = num(get(r, 'sec')) || 0, d = num(get(r, 'dist')) || 0, name = get(r, 'title') || tr('Ausdauer');
      if (ts == null || !(sec || d)) { skipped++; continue; }
      out.push({ id: 'c' + hash(ts + '|' + name + '|' + sec), start: ts, end: ts + (sec || 60) * 1000, day: !get(r, 'date').includes(':'), name, src: 'csv', items: [], cardio: { km: Math.round(d * (unit === 'mi' ? 1.609344 : 1) * 1000) / 1000, sec: Math.round(sec), kcal: Math.round(num(get(r, 'kcal')) || 0) } });
    }
    return { sessions: out.sort((a, b) => a.start - b.start), skipped };
  }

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
      if (u.startsWith('lb')) w = toKg(w);
      const title = get(row, 'title') || 'Training', key = ts + '|' + title;
      if (!by.has(key)) {
        const e = parse(get(row, 'end') || '');
        by.set(key, { id: 'i' + hash(key), start: ts, end: e && e > ts ? e : ts + 36e5, name: title, src: 'csv', ...(get(row, 'date').includes(':') ? {} : { day: true }), items: [] });
      }
      const s = by.get(key); let it = s.items.find(i => i.name === name);
      if (!it) s.items.push(it = { name, sets: [] });
      it.sets.push({ w, r: Math.round(r), t: /^w/i.test(get(row, 't')) ? 'w' : 'n' });
      names.set(name, (names.get(name) || 0) + 1); nsets++;
    }
    return { sessions: [...by.values()].sort((a, b) => a.start - b.start), names, skipped, nsets };
  }

  // Sprünge im Verlauf: Das übliche Gewicht ändert sich von einem Training zum nächsten um mehr als das 1,7-Fache
  // und bleibt dort. Meist war es ein anderes Gerät oder anders gezählt. Liefert die Stellen, ältestes zuerst.
  function jumps(sessions, exId) {
    const h = historyOf(sessions, exId).reverse().map(x => ({ ts: x.ts, w: Math.max(...x.sets.map(s => s.w || 0)) })).filter(x => x.w > 0), out = [];
    const med = a => [...a].sort((x, y) => x - y)[a.length >> 1];
    for (let i = 2; i <= h.length - 2; i++) {
      const A = h.slice(Math.max(0, i - 3), i).map(x => x.w), B = h.slice(i, i + 3).map(x => x.w), a = med(A), b = med(B), q = b / a;
      if ((q >= 1.7 && Math.min(...B) > Math.max(...A)) || (q <= 1 / 1.7 && Math.max(...B) < Math.min(...A))) if (!out.length || i > out.at(-1).i + 2) out.push({ i, ts: h[i].ts, before: h[i - 1].ts, a, b });
    }
    return out;
  }
  // ---------- Ränge ----------
  // 5 Stufen zu je 3 Abschnitten. Wert 1 = Mittelfeld erfahrener Kraftsportler (Gold III).
  const TIERS = [0, .4, .55, .7, .8, .9, 1, 1.12, 1.23, 1.35, 1.47, 1.58, 1.7, 1.9, 2.1];
  const tierOf = v => { let i = 0; while (i < 14 && v >= TIERS[i + 1]) i++; return { i, from: TIERS[i], to: TIERS[i + 1] ?? null, part: i === 14 ? 1 : (v - TIERS[i]) / (TIERS[i + 1] - TIERS[i]) }; };
  const LOWER = new Set(['Quadrizeps', 'Beinbeuger', 'Gesäß', 'Waden']);
  // Erwartetes 1RM: Kraft wächst mit Körpergewicht^0,67; ab 40 und unter 20 Jahren etwas weniger; ohne Angabe Mittelwert
  function expected(std, muscle, { kg, sex, age }) {
    const f = LOWER.has(muscle) ? .7 : .61, a = !age ? 1 : age > 40 ? Math.max(.5, 1 - .012 * (age - 40)) : age < 20 ? Math.max(.7, 1 - .03 * (20 - age)) : 1;
    return std * (kg / 82) ** .67 * (sex === 'f' ? f : sex === 'm' ? 1 : (1 + f) / 2) * a;
  }
  // Wert eines Muskels aus seinen Übungen: mittlerer der besten drei, damit ein Ausreißer nicht entscheidet
  const blend = a => { const b = [...a].sort((x, y) => y - x).slice(0, 3); return b.length === 2 ? (b[0] + b[1]) / 2 : b[b.length >> 1]; };
  // ---------- Kalorien ----------
  // Verbrauch in MET (1 MET = 1 kcal je kg und Stunde). Richtwerte nach dem Compendium of Physical Activities 2024,
  // Gehen und Laufen nach den ACSM-Formeln aus Tempo und Steigung, Rudern aus der Leistung (Concept2).
  const line = (x, pts) => { if (x <= pts[0][0]) return pts[0][1]; for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) { const [a, b] = pts[i - 1], [c, d] = pts[i]; return b + (d - b) * (x - a) / (c - a); } return pts.at(-1)[1]; };
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const MET = { bike: 7, air: 8, cross: 6, row: 6, run: 9, tread: 8, walk: 3.5, hike: 6, cycle: 7, swim: 6, rope: 11, stair: 9.3, pole: 4.5, other: 5 };
  function cardioKcal(c, kg) {
    if (!kg || !c.sec) return null; const h = c.sec / 3600, v = c.km ? c.km / h : 0, m = v * 1000 / 60, G = (c.inc || 0) / 100, t = c.type, climb = m => kg * 9.81 * m / .23 / 4184;
    let met = MET[t] ?? MET.other, extra = 0;
    if (['run', 'tread', 'walk', 'hike'].includes(t) && v) met = clamp((v < 7 || t === 'walk' || t === 'hike' ? .1 * m + 1.8 * m * G : .2 * m + .9 * m * G) + 3.5, 7, 80) / 3.5;
    if ((t === 'cycle' || t === 'bike') && v) met = line(v, [[12, 4], [18, 6.8], [21, 8], [24, 10], [28, 12], [32, 14]]);
    if (t === 'swim' && v) met = line(v, [[1, 4.5], [2, 5.8], [3, 8.3], [3.6, 9.8]]);
    if (t === 'row' && v) { const w = 2.8 * (v / 3.6) ** 3; return Math.round(clamp(w * 3.44 + 300 * kg / 79.4, 3.5 * kg, 15 * kg) * h); }
    if (t === 'stair' && c.fl) return Math.round(clamp(climb(c.fl * 3) + 1.5 * kg * h, 4 * kg * h, 14 * kg * h));
    if (c.hm && (t === 'hike' || t === 'cycle')) extra = climb(c.hm);
    return Math.round(met * kg * h + extra);
  }
  // Krafttraining: 3,5 MET bei langen Pausen bis 5 MET bei dichtem Training. Ohne Uhrzeit (Import) 3 Minuten je Satz.
  function liftKcal(s, kg) {
    const n = s.items.reduce((a, i) => a + i.sets.length, 0); if (!kg || !n) return null;
    const min = s.day ? n * 3 : clamp((s.end - s.start) / 6e4, 1, n * 8 + 10); return Math.round(clamp(3.5 + (n / (min / 60) - 10) / 14 * 1.5, 3.5, 5) * kg * min / 60);
  }
  const api = { cardioKcal, liftKcal, TIERS, tierOf, expected, blend, jumps, factor: () => 1, isRamp, derivePlan, guessUnit, buildCardio, DAY, roundTo, working, e1rm, mainWeight, historyOf, suggest, warmups, plates, trend, bests, weekStart, muscleSets, parseCSV, guessCols, dateParser, buildImport, nameKey, norm, hash };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Logic = api;
})(typeof self !== 'undefined' ? self : this);

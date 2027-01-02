const test = require('node:test'), a = require('node:assert/strict'), L = require('../logic.js');
const ex = { step: 2.5, rule: 'double', equip: 'bb' }, sch = { sets: 3, min: 6, max: 8 };
const h = (...xs) => xs.map(([w, ...rs], i) => ({ ts: 100 - i, sets: rs.map(r => ({ w, r })) }));

test('ohne Historie kein erfundenes Gewicht', () => a.equal(L.suggest(ex, sch, []).sets[0].w, null));
test('Obergrenze überall erreicht: Gewicht steigt', () => {
  const s = L.suggest(ex, sch, h([80, 8, 8, 8])); a.equal(s.move, 'up'); a.deepEqual(s.sets[0], { w: 82.5, r: 6 });
});
test('dazwischen: genau eine Wiederholung mehr', () =>
  a.deepEqual(L.suggest(ex, sch, h([80, 8, 7, 7])).sets.map(s => s.r), [8, 8, 7]));
test('zu wenige Sätze: keine Steigerung', () => a.equal(L.suggest(ex, sch, h([80, 8, 8])).move, 'hold'));
test('einmal gescheitert: halten, zweimal: 10 % runter', () => {
  a.equal(L.suggest(ex, sch, h([80, 5, 5, 4])).move, 'hold');
  const s = L.suggest(ex, sch, h([80, 5, 5, 4], [80, 5, 5, 5])); a.equal(s.move, 'down'); a.equal(s.sets[0].w, 72.5);
});
test('linear steigt ab Untergrenze, hold nie', () => {
  a.equal(L.suggest({ ...ex, rule: 'linear' }, sch, h([80, 6, 6, 6])).sets[0].w, 82.5);
  a.equal(L.suggest({ ...ex, rule: 'hold' }, sch, h([80, 8, 8, 8])).sets[0].w, 80);
});
test('Körpergewicht steigert Wiederholungen', () =>
  a.deepEqual(L.suggest({ ...ex, equip: 'bw' }, sch, h([0, 8, 8, 8])).sets.map(s => s.r), [9, 9, 9]));
test('Scheiben', () => {
  a.deepEqual(L.plates(100).out, [20, 20]); a.deepEqual(L.plates(102.5, 20, [1.25, 25, 20, 15]).out, [25, 15, 1.25]); a.equal(L.plates(101).rest, 0.5); a.ok(L.plates(15).rest < 0);
});
test('Varianten haben getrennte Historie', () => {
  const s = [{ id: 'x', start: 1, end: 2, items: [{ ex: 'a', sets: [{ w: 50, r: 8 }] }, { ex: 'b', sets: [{ w: 90, r: 8 }] }] }];
  a.equal(L.historyOf(s, 'a')[0].sets[0].w, 50);
});
test('Hevy-CSV', () => {
  const csv = '"title","start_time","end_time","description","exercise_title","superset_id","exercise_notes","set_index","set_type","weight_kg","reps","distance_km","duration_seconds","rpe"\n' +
    '"Push","28 Mar 2025, 17:29","28 Mar 2025, 18:31","","Bench Press (Barbell)","","gut, sehr gut",0,"warmup",40,8,,,\n' +
    '"Push","28 Mar 2025, 17:29","28 Mar 2025, 18:31","","Bench Press (Barbell)","","",1,"normal",82.5,8,,,8\n' +
    '"Push","28 Mar 2025, 17:29","28 Mar 2025, 18:31","","Plank","","",0,"normal",,,,60,\n';
  const [head, ...rows] = L.parseCSV(csv), c = L.guessCols(head), r = L.buildImport(rows, c, 'kg');
  a.equal(r.sessions.length, 1); a.equal(r.nsets, 2); a.equal(r.skipped, 1);
  const s = r.sessions[0]; a.equal(new Date(s.start).getHours(), 17); a.equal(s.end - s.start, 62 * 6e4);
  a.deepEqual(s.items[0].sets, [{ w: 40, r: 8, t: 'w' }, { w: 82.5, r: 8, t: 'n' }]);
});
test('Strong-CSV mit Semikolon, unbekannte CSV in lbs', () => {
  const [h1, ...r1] = L.parseCSV('Date;Workout Name;Exercise Name;Set Order;Weight;Weight Unit;Reps\n2024-05-02 18:00:00;A;Squat (Barbell);1;100;kg;5\n');
  const i1 = L.buildImport(r1, L.guessCols(h1), 'lbs'); a.equal(i1.sessions[0].items[0].sets[0].w, 100); a.equal(i1.sessions[0].name, 'A');
  const [h2, ...r2] = L.parseCSV('Workout Date,Workout,Exercise,Reps,Weight (lbs)\n05/13/2024,Day 1,Row,10,100\n');
  const i2 = L.buildImport(r2, L.guessCols(h2), 'lbs'); a.equal(i2.sessions[0].items[0].sets[0].w, 45.36); a.equal(new Date(i2.sessions[0].start).getMonth(), 4);
});
test('Namensabgleich unabhängig von Wortfolge', () => a.equal(L.nameKey('Bench Press (Barbell)'), L.nameKey('Barbell Bench Press')));
test('ansteigende Sätze: nur der Topsatz steigt', () => {
  const r = (...xs) => [{ ts: 2, sets: xs.map(([w, r]) => ({ w, r })) }];
  const a1 = L.suggest(ex, { sets: 3, min: 8, max: 10 }, r([20, 10], [40, 10], [50, 9])); a.deepEqual(a1.sets, [{ w: 20, r: 10 }, { w: 40, r: 10 }, { w: 50, r: 10 }]);
  const a2 = L.suggest(ex, { sets: 3, min: 8, max: 10 }, r([20, 10], [40, 10], [50, 10])); a.deepEqual(a2.sets.at(-1), { w: 52.5, r: 8 }); a.equal(a2.sets[1].w, 40); a.equal(a2.move, 'up');
  a.equal(L.suggest(ex, { sets: 3, min: 8, max: 10 }, [...r([20, 10], [60, 5]), ...r([20, 10], [60, 6])]).move, 'down');
  a.deepEqual(L.suggest(ex, { sets: 4, min: 8, max: 10 }, r([45, 10], [60, 8], [60, 7])).sets.map(s => s.w), [45, 60, 60, 60]);
});
test('Caliber: Pfund ohne Angabe wird erkannt', () => {
  const [h, ...r] = L.parseCSV('"Date","Title","Exercise","Set #","Reps","Weight","Time"\n"2026-01-02","push","Plate-Loaded Incline Chest Press","1","10","44.0925",""\n"2026-01-02","push","Plate-Loaded Incline Chest Press","2","9","110.231",""\n"2026-01-02","push","Cable Reverse Fly","1","10","6.61387",""\n'), c = L.guessCols(h);
  a.equal(L.guessUnit(r, c, h), 'lbs'); const s = L.buildImport(r, c, 'lbs').sessions[0]; a.equal(s.day, true); a.deepEqual(s.items[0].sets.map(x => x.w), [20, 50]); a.equal(s.items[1].sets[0].w, 3);
  a.equal(L.guessUnit([['60'], ['62.5'], ['100']], { w: 0, unit: -1 }, ['Weight']), 'kg');
});
test('Caliber-Ausdauer', () => {
  const [h, ...r] = L.parseCSV('"Date","Title","Distance","Time","Calories","Level","Speed"\n"2026-01-02","Hiking","5","7200","300","",""\n'), c = L.guessCols(h);
  a.deepEqual(L.buildCardio(r, c, 'mi').sessions[0].cardio, { km: 8.047, sec: 7200, kcal: 300 });
});
test('Plan aus dem Verlauf: Reihenfolge nach Wochentag im Namen', () => {
  const s = (name, d) => ({ id: name + d, name, start: Date.UTC(2026, 0, d, 12), end: 1, items: [{ ex: 'a', sets: [{ w: 20, r: 10 }, { w: 50, r: 9 }] }] });
  const p = L.derivePlan([s('pull / friday', 3), s('pull / friday', 10), s('upper / monday', 7), s('upper / monday', 14), s('einmalig', 9)], () => ({}));
  a.deepEqual(p.map(d => d.name), ['upper / monday', 'pull / friday']); a.deepEqual([p[0].items[0].sets, p[0].items[0].min, p[0].items[0].max], [2, 8, 10]);
});
test('Versionsnummer in version.js und sw.js gleich', () => {
  const v = f => /VERSION = '([^']+)'/.exec(require('node:fs').readFileSync(__dirname + '/../' + f, 'utf8'))[1]; a.equal(v('version.js'), v('sw.js'));
});
test('Zählweise: Verlauf wird umgerechnet', () => {
  const S = [{ id: 1, start: 1, end: 2, items: [{ ex: 'a', side: true, sets: [{ w: 50, r: 8 }] }] }, { id: 2, start: 3, end: 4, items: [{ ex: 'a', side: false, sets: [{ w: 90, r: 8 }] }] }];
  L.factor = (id, i) => i.side ? 2 : 1; a.deepEqual(L.historyOf(S, 'a').map(h => h.sets[0].w), [90, 100]); L.factor = () => 1;
});
test('Hevy in Pfund, englische und deutsche Datumsangaben', () => {
  const f = (w, d) => { const [h, ...r] = L.parseCSV(`title,start_time,end_time,exercise_title,set_index,set_type,${w},reps\nPush,"${d}","",Squat (Barbell),0,dropset,100,8\n`), c = L.guessCols(h); return L.buildImport(r, c, L.guessUnit(r, c, h)).sessions[0]; };
  a.equal(f('weight_lbs', 'Mar 28, 2025, 5:29 PM').items[0].sets[0].w, 45.36); a.equal(new Date(f('weight_kg', 'Mar 28, 2025, 5:29 PM').start).getHours(), 17);
  a.equal(new Date(f('weight_kg', '28 Dez. 2025, 17:29').start).getMonth(), 11); a.equal(f('weight_kg', '28 Dez. 2025, 17:29').items[0].sets[0].w, 100);
});
test('Sprünge im Verlauf', () => {
  const mk = ws => ws.map((w, i) => ({ id: 's' + i, start: i * 1e6 + 1, end: i * 1e6 + 2, items: [{ ex: 'x', sets: [{ w, r: 10 }] }] }));
  const j = L.jumps(mk([185, 190, 190, 60, 60, 62.5]), 'x'); a.equal(j.length, 1); a.equal(j[0].i, 3); a.equal(j[0].a, 190); a.equal(j[0].b, 60);
  a.equal(L.jumps(mk([50, 52.5, 55, 57.5, 60, 62.5]), 'x').length, 0); a.equal(L.jumps(mk([60, 60, 20, 60, 60]), 'x').length, 0);
});
test('Ränge', () => {
  a.equal(L.tierOf(0).i, 0); a.equal(L.tierOf(1).i, 6); a.equal(L.tierOf(1.34).i, 8); a.equal(L.tierOf(5).i, 14); a.equal(L.tierOf(5).to, null);
  a.equal(L.expected(98, 'Brust', { kg: 82, sex: 'm', age: 30 }), 98); a.ok(Math.abs(L.expected(98, 'Brust', { kg: 64, sex: 'f' }) - 51) < 2);
  a.ok(L.expected(98, 'Brust', { kg: 82, sex: 'm', age: 60 }) < 98 * .8); a.equal(L.blend([3, 1, 1.1, .5]), 1.1); a.equal(L.blend([1, 2]), 1.5); a.equal(L.blend([1]), 1);
});

test('Kalorien', () => {
  const k = (type, c) => L.cardioKcal({ type, sec: 3600, ...c }, 80);
  a.equal(k('pole'), 360); a.equal(L.cardioKcal({ type: 'run', sec: 3600 }, null), null);
  a.ok(Math.abs(k('run', { km: 10 }) - 842) < 5); a.ok(k('tread', { km: 10, inc: 2 }) > k('tread', { km: 10 })); a.ok(k('walk', { km: 5 }) > 200 && k('walk', { km: 5 }) < 320);
  a.ok(k('hike', { km: 4, hm: 500 }) > k('hike', { km: 4 }) + 350); a.ok(Math.abs(k('row', { km: 12 }) - 659) < 8); for (const t of ['tread', 'stair', 'bike', 'air', 'cross', 'row', 'run', 'walk', 'hike', 'cycle', 'swim', 'rope', 'pole', 'other']) for (const c of [{}, { km: .2 }, { km: 60 }, { fl: 900 }]) { const x = k(t, c); a.ok(x >= 100 && x <= 2000, t + JSON.stringify(c) + x); }
  const s = { start: 0, end: 36e5, items: [{ sets: Array(18).fill({}) }] }; a.ok(L.liftKcal(s, 80) > 280 && L.liftKcal(s, 80) < 400); a.ok(L.liftKcal({ ...s, end: 36e6 }, 80) < 800); a.equal(L.liftKcal(s, null), null);
});
test('Aufwärmen und Dehnen', () => {
  const src = f => require('fs').readFileSync(require('path').join(__dirname, '..', f), 'utf8'), [M, MUS] = new Function(src('data.js') + src('moves.js') + ';return [MOVES, MUSCLES]')(), img = new Function(src('images.js') + ';return IMAGES')();
  for (const k in M) { a.equal(M[k].length, 6, k); a.ok(img.ex.includes(k), 'Bild ' + k); M[k][2].split(' ').forEach(m => a.ok(MUS.includes(m) || m === 'Nacken', k + ' ' + m)); }
  for (const m of MUS.filter(x => x !== 'Sonstige')) for (const t of ['w', 's']) a.ok(Object.keys(M).some(k => k[0] === t && M[k][2].split(' ').includes(m)), t + ' ' + m);
});

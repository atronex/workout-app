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
  a.deepEqual(L.plates(102.5).out, [25, 15, 1.25]); a.equal(L.plates(101).rest, 0.5); a.ok(L.plates(15).rest < 0);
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

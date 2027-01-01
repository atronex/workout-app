/* Übungsbibliothek und Planvorlagen.
   Zeile: id | Name | englische Namen (für den Import, mit ; getrennt) | Hauptmuskel | Hilfsmuskeln | Gerät | Gewichtsschritt
   Gerät: bb Langhantel, db Kurzhantel, mc Maschine, cb Kabelzug, bw Körpergewicht, ot Sonstiges */
const MUSCLES = ['Brust', 'Rücken', 'Schultern', 'Bizeps', 'Trizeps', 'Quadrizeps', 'Beinbeuger', 'Gesäß', 'Waden', 'Bauch', 'Unterarme', 'Sonstige'];
const EQUIP = { bb: 'Langhantel', db: 'Kurzhantel', mc: 'Maschine', cb: 'Kabelzug', bw: 'Körpergewicht', ot: 'Sonstiges' };
const RULES = { double: 'Erst Wiederholungen, dann Gewicht', linear: 'Jedes Training mehr Gewicht', hold: 'Kein Vorschlag, nur letzte Werte' };

const LIBRARY = `
bench|Bankdrücken|Bench Press (Barbell);Barbell Bench Press|Brust|Trizeps,Schultern|bb|2.5
bench-inc|Schrägbankdrücken|Incline Bench Press (Barbell);Incline Barbell Bench Press|Brust|Schultern,Trizeps|bb|2.5
bench-dec|Negativbankdrücken|Decline Bench Press (Barbell)|Brust|Trizeps|bb|2.5
bench-close|Enges Bankdrücken|Bench Press - Close Grip (Barbell);Close Grip Bench Press|Trizeps|Brust|bb|2.5
bench-db|Kurzhantel-Bankdrücken|Bench Press (Dumbbell);Dumbbell Bench Press|Brust|Trizeps,Schultern|db|2
bench-inc-db|Kurzhantel-Schrägbankdrücken|Incline Bench Press (Dumbbell);Incline Dumbbell Bench Press|Brust|Schultern,Trizeps|db|2
bench-smith|Bankdrücken Multipresse|Bench Press (Smith Machine);Smith Machine Bench Press|Brust|Trizeps|bb|2.5
bench-inc-smith|Schrägbankdrücken Multipresse|Incline Bench Press (Smith Machine)|Brust|Schultern,Trizeps|bb|2.5
press-mc|Brustpresse|Chest Press (Machine);Machine Chest Press|Brust|Trizeps,Schultern|mc|5
press-inc-mc|Schrägbrustpresse|Incline Chest Press (Machine)|Brust|Schultern,Trizeps|mc|5
fly-db|Fliegende Kurzhantel|Chest Fly (Dumbbell);Dumbbell Fly|Brust||db|1
fly-mc|Butterfly|Chest Fly (Machine);Butterfly (Pec Deck);Pec Deck|Brust||mc|5
fly-cb|Cable Crossover|Cable Fly Crossovers;Cable Crossover;Chest Fly (Cable);Cable Fly|Brust||cb|2.5
dip|Dips|Chest Dip;Dip;Triceps Dip;Dips|Brust|Trizeps|bw|2.5
pushup|Liegestütze|Push Up;Push Ups;Pushup|Brust|Trizeps|bw|2.5
deadlift|Kreuzheben|Deadlift (Barbell);Deadlift;Barbell Deadlift;Conventional Deadlift|Rücken|Gesäß,Beinbeuger|bb|5
deadlift-trap|Kreuzheben Trap-Bar|Deadlift (Trap bar);Trap Bar Deadlift|Rücken|Quadrizeps,Gesäß|bb|5
pullup|Klimmzüge|Pull Up;Pull Ups;Pullup;Wide Pull Up|Rücken|Bizeps|bw|2.5
chinup|Klimmzüge Untergriff|Chin Up;Chin Ups|Rücken|Bizeps|bw|2.5
pullup-assist|Klimmzüge mit Unterstützung|Pull Up (Assisted);Assisted Pull Up|Rücken|Bizeps|mc|5
lat|Latzug|Lat Pulldown (Cable);Lat Pulldown;Cable Lat Pulldown|Rücken|Bizeps|cb|5
lat-close|Latzug eng|Lat Pulldown - Close Grip (Cable);Close Grip Lat Pulldown|Rücken|Bizeps|cb|5
lat-mc|Latzugmaschine|Lat Pulldown (Machine)|Rücken|Bizeps|mc|5
pullover-cb|Kabel-Überzüge|Straight Arm Lat Pulldown (Cable);Straight Arm Pulldown|Rücken||cb|2.5
row-bb|Langhantelrudern|Bent Over Row (Barbell);Barbell Row;Bent Over Barbell Row|Rücken|Bizeps|bb|2.5
row-pendlay|Pendlay Row|Pendlay Row (Barbell);Pendlay Row|Rücken|Bizeps|bb|2.5
row-db|Kurzhantelrudern|Dumbbell Row;Bent Over Row (Dumbbell);One Arm Dumbbell Row|Rücken|Bizeps|db|2
row-cb|Kabelrudern sitzend|Seated Cable Row - V Grip (Cable);Seated Cable Row;Seated Row (Cable)|Rücken|Bizeps|cb|5
row-mc|Rudermaschine sitzend|Seated Row (Machine);Machine Row|Rücken|Bizeps|mc|5
row-tbar|T-Bar-Rudern|T Bar Row;T-Bar Row|Rücken|Bizeps|ot|2.5
row-chest|Rudern brustgestützt|Chest Supported Incline Row (Dumbbell);Chest Supported Row|Rücken|Bizeps|db|2
hyper|Rückenstrecker|Back Extension (Hyperextension);Back Extension;Hyperextension|Rücken|Gesäß,Beinbeuger|bw|2.5
shrug|Shrugs|Shrug (Dumbbell);Dumbbell Shrug;Shrug (Barbell)|Rücken|Unterarme|db|2
ohp|Schulterdrücken Langhantel|Overhead Press (Barbell);Standing Military Press (Barbell);Barbell Overhead Press|Schultern|Trizeps|bb|2.5
ohp-db|Schulterdrücken Kurzhantel|Shoulder Press (Dumbbell);Dumbbell Shoulder Press;Overhead Press (Dumbbell);Seated Dumbbell Shoulder Press|Schultern|Trizeps|db|2
ohp-mc|Schulterpresse|Seated Shoulder Press (Machine);Shoulder Press (Machine);Machine Shoulder Press|Schultern|Trizeps|mc|5
ohp-arnold|Arnold Press|Arnold Press (Dumbbell);Arnold Press|Schultern|Trizeps|db|2
lateral-db|Seitheben|Lateral Raise (Dumbbell);Dumbbell Lateral Raise|Schultern||db|1
lateral-cb|Seitheben Kabel|Lateral Raise (Cable);Single Arm Lateral Raise (Cable);Cable Lateral Raise|Schultern||cb|1.25
lateral-mc|Seitheben Maschine|Lateral Raise (Machine);Machine Lateral Raise|Schultern||mc|2.5
front-db|Frontheben|Front Raise (Dumbbell);Dumbbell Front Raise|Schultern||db|1
rear-db|Reverse Flys|Rear Delt Reverse Fly (Dumbbell);Dumbbell Rear Delt Fly|Schultern|Rücken|db|1
rear-mc|Reverse Butterfly|Rear Delt Reverse Fly (Machine);Reverse Pec Deck|Schultern|Rücken|mc|5
facepull|Face Pulls|Face Pull;Face Pulls|Schultern|Rücken|cb|2.5
upright|Aufrechtes Rudern|Upright Row (Barbell);Upright Row|Schultern|Rücken|bb|2.5
curl-bb|Langhantel-Curls|Bicep Curl (Barbell);Barbell Curl|Bizeps|Unterarme|bb|2.5
curl-ez|SZ-Curls|EZ Bar Biceps Curl;EZ Bar Curl|Bizeps|Unterarme|ot|2.5
curl-db|Kurzhantel-Curls|Bicep Curl (Dumbbell);Dumbbell Curl|Bizeps|Unterarme|db|1
curl-hammer|Hammercurls|Hammer Curl (Dumbbell);Hammer Curl|Bizeps|Unterarme|db|1
curl-inc|Schrägbank-Curls|Seated Incline Curl (Dumbbell);Incline Dumbbell Curl|Bizeps||db|1
curl-cb|Kabel-Curls|Bicep Curl (Cable);Cable Curl|Bizeps|Unterarme|cb|2.5
curl-preacher|Scottcurls|Preacher Curl (Barbell);Preacher Curl (Dumbbell);Preacher Curl|Bizeps||ot|2.5
curl-mc|Bizepsmaschine|Bicep Curl (Machine);Preacher Curl (Machine)|Bizeps||mc|2.5
tri-push|Trizepsdrücken Kabel|Triceps Pushdown;Tricep Pushdown;Triceps Extension (Cable)|Trizeps||cb|2.5
tri-rope|Trizepsdrücken Seil|Triceps Rope Pushdown;Rope Pushdown|Trizeps||cb|2.5
tri-over|Trizepsstrecken über Kopf|Overhead Triceps Extension (Cable);Overhead Tricep Extension|Trizeps||cb|2.5
tri-over-db|Trizepsstrecken Kurzhantel|Triceps Extension (Dumbbell)|Trizeps||db|1
skull|Skull Crushers|Skullcrusher (Barbell);Skull Crusher;Skullcrusher|Trizeps||ot|2.5
squat|Kniebeuge|Squat (Barbell);Barbell Squat;Back Squat;Barbell Back Squat|Quadrizeps|Gesäß|bb|2.5
squat-front|Frontkniebeuge|Front Squat;Front Squat (Barbell)|Quadrizeps|Gesäß|bb|2.5
squat-smith|Kniebeuge Multipresse|Squat (Smith Machine);Smith Machine Squat|Quadrizeps|Gesäß|bb|2.5
squat-hack|Hackenschmidt-Kniebeuge|Hack Squat (Machine);Hack Squat|Quadrizeps|Gesäß|mc|5
squat-goblet|Goblet Squat|Goblet Squat|Quadrizeps|Gesäß|db|2
squat-bulg|Bulgarische Split-Kniebeuge|Bulgarian Split Squat;Bulgarian Split Squat (Dumbbell)|Quadrizeps|Gesäß|db|2
lunge|Ausfallschritte|Lunge (Dumbbell);Walking Lunge (Dumbbell);Dumbbell Lunge|Quadrizeps|Gesäß|db|2
legpress|Beinpresse|Leg Press (Machine);Leg Press;Leg Press Horizontal (Machine)|Quadrizeps|Gesäß|mc|10
legext|Beinstrecker|Leg Extension (Machine);Leg Extension|Quadrizeps||mc|5
rdl|Rumänisches Kreuzheben|Romanian Deadlift (Barbell);Romanian Deadlift;Barbell Romanian Deadlift|Beinbeuger|Gesäß,Rücken|bb|2.5
rdl-db|Rumänisches Kreuzheben Kurzhantel|Romanian Deadlift (Dumbbell);Dumbbell Romanian Deadlift|Beinbeuger|Gesäß|db|2
legcurl-sit|Beinbeuger sitzend|Seated Leg Curl (Machine);Seated Leg Curl|Beinbeuger||mc|5
legcurl-lie|Beinbeuger liegend|Lying Leg Curl (Machine);Lying Leg Curl|Beinbeuger||mc|5
hipthrust|Hip Thrust|Hip Thrust (Barbell);Hip Thrust;Barbell Hip Thrust|Gesäß|Beinbeuger|bb|5
hipthrust-mc|Hip-Thrust-Maschine|Hip Thrust (Machine);Glute Bridge (Machine)|Gesäß|Beinbeuger|mc|5
abduct|Abduktorenmaschine|Hip Abduction (Machine);Hip Abduction|Gesäß||mc|5
adduct|Adduktorenmaschine|Hip Adduction (Machine);Hip Adduction|Sonstige||mc|5
kickback|Kabel-Kickbacks|Glute Kickback (Cable);Standing Cable Glute Kickbacks|Gesäß||cb|2.5
calf-stand|Wadenheben stehend|Standing Calf Raise (Machine);Standing Calf Raise|Waden||mc|5
calf-sit|Wadenheben sitzend|Seated Calf Raise;Seated Calf Raise (Machine)|Waden||mc|5
calf-press|Wadenheben Beinpresse|Calf Press (Machine);Calf Press|Waden||mc|10
crunch|Crunches|Crunch;Crunches|Bauch||bw|2.5
crunch-cb|Kabel-Crunches|Cable Crunch;Crunch (Cable)|Bauch||cb|2.5
crunch-mc|Bauchmaschine|Crunch (Machine);Machine Crunch|Bauch||mc|5
legraise|Beinheben hängend|Hanging Leg Raise;Leg Raise|Bauch||bw|2.5
abwheel|Ab Wheel|Ab Wheel;Ab Wheel Rollout|Bauch||bw|2.5
wrist|Handgelenk-Curls|Seated Palms Up Wrist Curl;Wrist Curl|Unterarme||db|1
`.trim().split('\n').map(l => {
  const [id, name, en, muscle, sec, equip, step] = l.split('|');
  return { id, name, en: en.split(';'), muscle, sec: sec ? sec.split(',') : [], equip, step: +step, rule: 'double', bar: id.includes('smith') ? 15 : 20 };
});

// Tage: [Name, [Übung, Sätze, min, max, Pause in Sekunden], ...]
const TEMPLATES = [
  { name: 'Push Pull Beine', info: '3 Tage im Wechsel, auch 6-mal pro Woche möglich', days: [
    ['Push', ['bench', 3, 6, 8, 180], ['ohp-db', 3, 8, 10, 120], ['press-inc-mc', 3, 8, 12, 120], ['lateral-db', 3, 12, 15, 60], ['tri-rope', 3, 10, 12, 75]],
    ['Pull', ['row-bb', 3, 6, 8, 180], ['lat', 3, 8, 12, 120], ['row-cb', 3, 8, 12, 120], ['facepull', 3, 12, 15, 60], ['curl-db', 3, 8, 12, 75]],
    ['Beine', ['squat', 3, 6, 8, 180], ['rdl', 3, 8, 10, 150], ['legpress', 3, 10, 12, 120], ['legcurl-sit', 3, 10, 12, 90], ['calf-stand', 3, 10, 15, 60]]] },
  { name: 'Oberkörper Unterkörper', info: '4 Tage pro Woche, jeder Tag zweimal', days: [
    ['Oberkörper', ['bench', 3, 6, 8, 180], ['row-bb', 3, 6, 8, 180], ['ohp-db', 3, 8, 10, 120], ['lat', 3, 8, 12, 120], ['curl-db', 2, 8, 12, 75], ['tri-push', 2, 10, 12, 75]],
    ['Unterkörper', ['squat', 3, 6, 8, 180], ['rdl', 3, 8, 10, 150], ['legext', 3, 10, 12, 90], ['legcurl-sit', 3, 10, 12, 90], ['calf-stand', 3, 10, 15, 60], ['crunch-cb', 3, 10, 15, 60]]] },
  { name: 'Ganzkörper', info: '2 bis 3 Tage pro Woche, gut für den Einstieg', days: [
    ['Ganzkörper A', ['squat', 3, 6, 8, 180], ['bench', 3, 6, 8, 180], ['row-cb', 3, 8, 12, 120], ['lateral-db', 2, 12, 15, 60], ['crunch-cb', 2, 10, 15, 60]],
    ['Ganzkörper B', ['deadlift', 3, 5, 6, 180], ['ohp', 3, 6, 8, 150], ['lat', 3, 8, 12, 120], ['legpress', 2, 10, 12, 120], ['curl-db', 2, 8, 12, 75]]] }
];

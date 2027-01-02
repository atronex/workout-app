/* Übungsbibliothek und Planvorlagen.
   Zeile: id | Name | englische Namen (für den Import, mit ; getrennt) | Hauptmuskel | Hilfsmuskeln | Gerät | Gewichtsschritt
   Optional am Ende: | Grundübung, zu der diese eine Variante ist
   Gerät: bb Langhantel, db Kurzhantel, mc Maschine, pl Maschine mit Scheiben, cb Kabelzug, bw Körpergewicht, ot Sonstiges */
const MUSCLES = ['Brust', 'Rücken', 'Schultern', 'Bizeps', 'Trizeps', 'Quadrizeps', 'Beinbeuger', 'Gesäß', 'Waden', 'Bauch', 'Unterarme', 'Sonstige'];
const EQUIP = { bb: 'Langhantel', db: 'Kurzhantel', mc: 'Maschine mit Steckgewicht', pl: 'Maschine mit Scheiben', cb: 'Kabelzug', bw: 'Körpergewicht', ot: 'Sonstiges' };
const RULES = { double: 'Erst Wiederholungen, dann Gewicht', linear: 'Jedes Training mehr Gewicht', hold: 'Kein Vorschlag, nur letzte Werte' };

const LIBRARY = `
bench|Bankdrücken|Bench Press (Barbell);Barbell Bench Press|Brust|Trizeps,Schultern|bb|2.5
bench-inc|Schrägbankdrücken|Incline Bench Press (Barbell);Incline Barbell Bench Press|Brust|Schultern,Trizeps|bb|2.5
bench-dec|Negativbankdrücken|Decline Bench Press (Barbell)|Brust|Trizeps|bb|2.5
bench-close|Enges Bankdrücken|Bench Press - Close Grip (Barbell);Close Grip Bench Press|Trizeps|Brust|bb|2.5
bench-db|Kurzhantel-Bankdrücken|Bench Press (Dumbbell);Dumbbell Bench Press|Brust|Trizeps,Schultern|db|2
bench-inc-db|Kurzhantel-Schrägbankdrücken|Incline Bench Press (Dumbbell);Incline Dumbbell Bench Press|Brust|Schultern,Trizeps|db|2
bench-smith|Bankdrücken Multipresse|Bench Press (Smith Machine);Smith Machine Bench Press|Brust|Trizeps|bb|2.5
bench-inc-smith|Schrägbankdrücken Multipresse|Incline Bench Press (Smith Machine);Smith Machine Incline Bench Press|Brust|Schultern,Trizeps|bb|2.5
press-mc|Brustpresse|Chest Press (Machine);Machine Chest Press;Brustpresse mit Steckgewicht|Brust|Trizeps,Schultern|mc|5
press-inc-mc|Brustpresse schräg|Incline Chest Press (Machine);Machine Incline Chest Press;Schrägbrustpresse mit Steckgewicht|Brust|Schultern,Trizeps|mc|5
fly-db|Kurzhantel-Fly|Chest Fly (Dumbbell);Dumbbell Fly;Fliegende Kurzhantel|Brust||db|1
fly-mc|Butterfly|Chest Fly (Machine);Butterfly (Pec Deck);Pec Deck;Machine Pec Deck Fly|Brust||mc|5
fly-pad|Butterfly mit Armpolstern|Pec Deck (Arm Pads);Pectoral Machine;Technogym Pectoral;Pec Deck mit Polstern;Brustmaschine mit Armpolstern|Brust||mc|5|fly-mc
fly-cb|Cable Fly|Cable Fly Crossovers;Cable Crossover;Chest Fly (Cable);Cable Fly;Cable Standing Fly;Cable Crossover|Brust||cb|2.5
dip|Dips|Chest Dip;Dip;Triceps Dip;Dips|Brust|Trizeps|bw|2.5
pushup|Liegestütze|Push Up;Push Ups;Pushup|Brust|Trizeps|bw|2.5
deadlift|Kreuzheben|Deadlift (Barbell);Deadlift;Barbell Deadlift;Conventional Deadlift|Rücken|Gesäß,Beinbeuger|bb|5
deadlift-trap|Kreuzheben Trap-Bar|Deadlift (Trap bar);Trap Bar Deadlift|Rücken|Quadrizeps,Gesäß|bb|5
pullup|Klimmzüge|Pull Up;Pull Ups;Pullup;Wide Pull Up|Rücken|Bizeps|bw|2.5
chinup|Klimmzüge Untergriff|Chin Up;Chin Ups|Rücken|Bizeps|bw|2.5
pullup-assist|Klimmzüge mit Unterstützung|Pull Up (Assisted);Assisted Pull Up;Machine Assisted Pull-Up|Rücken|Bizeps|mc|5
lat|Latzug|Lat Pulldown (Cable);Lat Pulldown;Cable Lat Pulldown|Rücken|Bizeps|cb|5
lat-close|Latzug eng|Lat Pulldown - Close Grip (Cable);Close Grip Lat Pulldown;Cable Lat Close Grip Pulldown|Rücken|Bizeps|cb|5
lat-mc|Latzugmaschine|Lat Pulldown (Machine)|Rücken|Bizeps|mc|5
pullover-cb|Kabel-Pullover|Straight Arm Lat Pulldown (Cable);Straight Arm Pulldown;Kabel-Überzüge|Rücken||cb|2.5
row-bb|Langhantelrudern|Bent Over Row (Barbell);Barbell Row;Bent Over Barbell Row|Rücken|Bizeps|bb|2.5
row-pendlay|Pendlay Row|Pendlay Row (Barbell);Pendlay Row|Rücken|Bizeps|bb|2.5
row-db|Kurzhantelrudern|Dumbbell Row;Bent Over Row (Dumbbell);One Arm Dumbbell Row|Rücken|Bizeps|db|2
row-cb|Kabelrudern sitzend|Seated Cable Row - V Grip (Cable);Seated Cable Row;Seated Row (Cable);Cable Seated Row|Rücken|Bizeps|cb|5
row-mc|Rudermaschine|Seated Row (Machine);Machine Row;Machine Seated Row;Rudermaschine mit Steckgewicht|Rücken|Bizeps|mc|5
row-tbar|T-Bar-Rudern|T Bar Row;T-Bar Row|Rücken|Bizeps|ot|2.5
row-chest|Rudern brustgestützt|Chest Supported Incline Row (Dumbbell);Chest Supported Row|Rücken|Bizeps|db|2
hyper|Rückenstrecker|Back Extension (Hyperextension);Back Extension;Hyperextension;Weighted Hyperextension|Rücken|Gesäß,Beinbeuger|bw|2.5
shrug|Shrugs|Shrug (Dumbbell);Dumbbell Shrug;Shrug (Barbell)|Rücken|Unterarme|db|2
ohp|Schulterdrücken Langhantel|Overhead Press (Barbell);Standing Military Press (Barbell);Barbell Overhead Press|Schultern|Trizeps|bb|2.5
ohp-db|Schulterdrücken Kurzhantel|Shoulder Press (Dumbbell);Dumbbell Shoulder Press;Overhead Press (Dumbbell);Seated Dumbbell Shoulder Press|Schultern|Trizeps|db|2
ohp-mc|Schulterpresse|Seated Shoulder Press (Machine);Shoulder Press (Machine);Machine Shoulder Press;Schulterpresse mit Steckgewicht|Schultern|Trizeps|mc|5
ohp-arnold|Arnold Press|Arnold Press (Dumbbell);Arnold Press|Schultern|Trizeps|db|2
lateral-db|Seitheben|Lateral Raise (Dumbbell);Dumbbell Lateral Raise|Schultern||db|1
lateral-cb|Seitheben Kabel|Lateral Raise (Cable);Cable Lateral Raise|Schultern||cb|1.25
lateral-mc|Seitheben Maschine|Lateral Raise (Machine);Machine Lateral Raise|Schultern||mc|2.5
front-db|Frontheben|Front Raise (Dumbbell);Dumbbell Front Raise|Schultern||db|1
rear-db|Reverse Flys|Rear Delt Reverse Fly (Dumbbell);Dumbbell Rear Delt Fly|Schultern|Rücken|db|1
rear-mc|Reverse Butterfly|Rear Delt Reverse Fly (Machine);Reverse Pec Deck;Machine Seated Reverse Fly|Schultern|Rücken|mc|2.5
facepull|Face Pulls|Face Pull;Face Pulls;Cable Standing Rear Delt Row with Rope (Face Pull)|Schultern|Rücken|cb|2.5
upright|Aufrechtes Rudern|Upright Row (Barbell);Upright Row|Schultern|Rücken|bb|2.5
curl-bb|Langhantel-Curls|Bicep Curl (Barbell);Barbell Curl|Bizeps|Unterarme|bb|2.5
curl-ez|SZ-Curls|EZ Bar Biceps Curl;EZ Bar Curl|Bizeps|Unterarme|ot|2.5
curl-db|Kurzhantel-Curls|Bicep Curl (Dumbbell);Dumbbell Curl|Bizeps|Unterarme|db|1
curl-hammer|Hammercurls|Hammer Curl (Dumbbell);Hammer Curl|Bizeps|Unterarme|db|1
curl-inc|Schrägbank-Curls|Seated Incline Curl (Dumbbell);Incline Dumbbell Curl|Bizeps||db|1
curl-cb|Kabel-Curls|Bicep Curl (Cable);Cable Curl|Bizeps|Unterarme|cb|2.5
curl-preacher|Scottcurls|Preacher Curl (Barbell);Preacher Curl (Dumbbell);Preacher Curl|Bizeps||ot|2.5
curl-mc|Bizepsmaschine|Bicep Curl (Machine);Preacher Curl (Machine);Machine Preacher Curl|Bizeps||mc|2.5
tri-push|Trizepsdrücken Kabel|Triceps Pushdown;Tricep Pushdown;Triceps Extension (Cable);Cable Tricep Pushdown|Trizeps||cb|2.5
tri-rope|Trizepsdrücken Seil|Triceps Rope Pushdown;Rope Pushdown;Cable Tricep Pushdown (With Rope Attachment)|Trizeps||cb|2.5
tri-over-db|Trizepsstrecken Kurzhantel|Triceps Extension (Dumbbell)|Trizeps||db|1
skull|Skull Crushers|Skullcrusher (Barbell);Skull Crusher;Skullcrusher|Trizeps||ot|2.5
squat|Kniebeuge|Squat (Barbell);Barbell Squat;Back Squat;Barbell Back Squat|Quadrizeps|Gesäß|bb|2.5
squat-front|Frontkniebeuge|Front Squat;Front Squat (Barbell)|Quadrizeps|Gesäß|bb|2.5
squat-smith|Kniebeuge Multipresse|Squat (Smith Machine);Smith Machine Squat|Quadrizeps|Gesäß|bb|2.5
squat-hack|Hackenschmidt-Kniebeuge|Hack Squat (Machine);Hack Squat;Sled Hack Squat|Quadrizeps|Gesäß|mc|5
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
adduct|Adduktorenmaschine|Hip Adduction (Machine);Hip Adduction;Machine Seated Hip Adduction|Sonstige||mc|5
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
press-pl|Brustpresse (Scheiben)|Plate-Loaded Chest Press;Iso-Lateral Chest Press (Machine);Brustpresse mit Scheiben|Brust|Trizeps,Schultern|pl|2.5|press-mc
press-inc-pl|Brustpresse schräg (Scheiben)|Plate-Loaded Incline Chest Press;Schrägbrustpresse mit Scheiben|Brust|Schultern,Trizeps|pl|2.5|press-inc-mc
press-dec-pl|Brustpresse negativ (Scheiben)|Plate-Loaded Decline Chest Press;Negativbrustpresse mit Scheiben|Brust|Trizeps|pl|2.5|press-dec-mc
press-dec-mc|Brustpresse negativ|Machine Decline Chest Press;Decline Chest Press (Machine);Negativbrustpresse mit Steckgewicht|Brust|Trizeps|mc|5
fly-seat-mc|Fly-Maschine sitzend|Machine Seated Fly;Fliegende Maschine sitzend|Brust||mc|2.5|fly-mc
fly-seat-cb|Cable Fly sitzend|Cable Seated Fly;Seated Chest Flys (Cable);Kabel-Fliegende sitzend|Brust||cb|2.5|fly-cb
fly-dec-cb|Cable Fly von oben|Cable Standing Decline Fly;Kabel-Fliegende nach unten|Brust||cb|2.5|fly-cb
fly-inc-cb|Cable Fly von unten|Cable Standing Incline Fly;Low Cable Fly Crossovers;Kabel-Fliegende nach oben|Brust||cb|2.5|fly-cb
lat-uni|Latzug einarmig|Cable Single Arm Lat Pulldown;Single Arm Lat Pulldown|Rücken|Bizeps|cb|2.5|lat
pullover-rope|Kabel-Pullover mit Seil|Cable Bent-Over Pullover (With Rope);Rope Straight Arm Pulldown;Kabel-Überzüge mit Seil|Rücken||cb|2.5|pullover-bent
pullover-bent|Kabel-Pullover vorgebeugt|Cable Bent-Over Pullover;Kabel-Überzüge vorgebeugt|Rücken||cb|2.5
row-mc-wide|Rudermaschine breiter Griff|Machine Seated Row (Horizontal Grip);Rudermaschine, breiter Griff|Rücken|Bizeps|mc|5|row-mc
row-pl|Rudermaschine (Scheiben)|Plate-Loaded Seated Row;Iso-Lateral Row (Machine);Rudermaschine mit Scheiben|Rücken|Bizeps|pl|5|row-mc
row-high|Hohes Rudern Maschine|Machine Seated High Row;Iso-Lateral High Row (Machine)|Rücken|Bizeps|mc|5
row-cb-uni|Kabelrudern einarmig|Cable Single Arm Seated Row;Single Arm Cable Row|Rücken|Bizeps|cb|5|row-cb
row-tbar-lie|T-Bar-Rudern liegend|Lying T-Bar Row|Rücken|Bizeps|ot|2.5
row-tbar-std|T-Bar-Rudern stehend|Standing T-Bar Row|Rücken|Bizeps|ot|2.5
ohp-pl|Schulterpresse (Scheiben)|Plate-Loaded Shoulder Press;Schulterpresse mit Scheiben|Schultern|Trizeps|pl|2.5|ohp-mc
lateral-cb-uni|Seitheben Kabel einarmig|Cable Single Arm Lateral Raise;Single Arm Lateral Raise (Cable)|Schultern||cb|1.25|lateral-cb
lateral-inc|Seitheben Schrägbank|Dumbbell Incline Lateral Raise|Schultern||db|1
rear-cb|Reverse Flys Kabel|Cable Reverse Fly;Rear Delt Reverse Fly (Cable)|Schultern|Rücken|cb|1
rear-cb-uni|Reverse Flys Kabel einarmig|Cable Single Arm Reverse Fly|Schultern|Rücken|cb|1.25|rear-cb
curl-seat|Kurzhantel-Curls sitzend|Dumbbell Seated Curl;Seated Dumbbell Curl|Bizeps|Unterarme|db|1|curl-db
curl-hammer-cb|Hammercurls am Kabel|Cable Hammer Curl;Rope Cable Curl|Bizeps|Unterarme|cb|2.5
curl-rev-cb|Reverse Curls Kabel|Cable Reverse Curl;Reverse Curl (Cable)|Unterarme|Bizeps|cb|2.5
tri-ext-cb|Trizeps über Kopf (Seil)|Cable Tricep Extension;Overhead Triceps Extension (Cable);Overhead Tricep Extension;Overhead-Trizepsstrecken Seil|Trizeps||cb|2.5
tri-ext-sz|Trizeps über Kopf (SZ-Stange)|Cable Overhead Triceps Extension (EZ Bar);Overhead-Trizepsstrecken SZ-Stange|Trizeps||cb|2.5|tri-ext-cb
tri-ext-bent|Trizepsstrecken Kabel vorgebeugt|Cable Bent-Over Tricep Extension|Trizeps||cb|2.5|tri-ext-cb
tri-uni|Trizepsdrücken einarmig|Cable Single Arm Tricep Pushdown;Single Arm Triceps Pushdown (Cable)|Trizeps||cb|1.25|tri-push
tri-kick-cb|Trizeps-Kickbacks Kabel|Cable Single Arm Standing Tricep Kickback|Trizeps||cb|1.25
legpress-45|Beinpresse 45°|Sled 45° Leg Press;Leg Press 45 Degrees|Quadrizeps|Gesäß|pl|10
legpress-seat|Beinpresse sitzend|Machine Seated Leg Press|Quadrizeps|Gesäß|mc|10
legpress-uni|Beinpresse sitzend einbeinig|Machine Single-Leg Seated Leg Press|Quadrizeps|Gesäß|mc|5|legpress-seat
legext-uni|Beinstrecker einbeinig|Machine Single-Leg Extension;Single Leg Extensions|Quadrizeps||mc|5|legext
rdl-smith|Rumänisches Kreuzheben Multipresse|Smith Machine Romanian Deadlift|Beinbeuger|Gesäß,Rücken|bb|2.5|rdl
calf-45|Wadenheben Beinpresse 45°|Sled 45° Calf Raise|Waden||pl|10|calf-press
`.trim().split('\n').map(l => {
  const [id, name, en, muscle, sec, equip, step, base] = l.split('|'), help = id === 'pullup-assist'; // Gewicht = Unterstützung, weniger ist schwerer
  return { id, name, en: en.split(';'), muscle, sec: sec ? sec.split(',') : [], equip, step: +step, rule: help ? 'hold' : 'double', bar: equip === 'pl' ? 0 : id.includes('smith') ? 15 : 20, ...(help ? { assist: true } : {}), ...(/^(press|ohp).*-pl$/.test(id) ? { side: true } : {}), ...(base ? { base } : {}) };
});

// Grundauswahl: diese Übungen stehen sofort in der Liste, dazu alles aus den eigenen Plänen.
// Der Rest bleibt über die Suche, "Alle anzeigen" und den Import erreichbar.
const CORE = new Set(('bench bench-db press-mc press-inc-mc press-pl press-inc-pl fly-mc fly-pad dip ' +
  'lat row-cb row-mc pullup deadlift hyper pullover-bent ohp-mc ohp-pl ohp-db lateral-db lateral-mc rear-mc facepull ' +
  'curl-db curl-inc curl-mc curl-hammer-cb tri-push tri-rope tri-uni tri-ext-cb tri-ext-sz ' +
  'squat legpress-45 legpress-seat legext legcurl-sit legcurl-lie rdl hipthrust-mc abduct adduct calf-stand calf-sit crunch-mc legraise').split(' '));

// Tage: [Name, [Übung, Sätze, min, max, Pause in Sekunden], ...]

// Ränge: geschätztes 1RM eines erfahrenen Mannes mit 82 kg (Mittelfeld = Gold), Gesamtgewicht beider Seiten bzw. Hanteln.
// Bei Klimmzügen und Dips zählt das Körpergewicht mit. Grobe Richtwerte, an veröffentlichten Krafttabellen ausgerichtet.
const STD = Object.fromEntries('bench 98 bench-inc 86 bench-dec 100 bench-close 88 bench-db 80 bench-inc-db 72 bench-smith 92 bench-inc-smith 82 press-mc 90 press-inc-mc 82 press-dec-mc 98 press-pl 100 press-inc-pl 92 press-dec-pl 115 fly-db 45 fly-mc 85 fly-pad 85 fly-seat-mc 80 fly-cb 39 dip 137 lat 83 lat-close 83 lat-mc 82 pullup 120 chinup 122 row-bb 88 row-pendlay 85 row-db 90 row-cb 86 row-mc 92 row-mc-wide 85 row-pl 100 row-high 90 row-tbar 80 row-tbar-std 80 row-tbar-lie 70 row-cb-uni 47 lat-uni 45 pullover-cb 50 pullover-rope 48 pullover-bent 48 deadlift 152 deadlift-trap 160 ohp 63 ohp-db 58 ohp-arnold 50 ohp-mc 68 ohp-pl 78 lateral-db 30 lateral-inc 24 lateral-mc 57 front-db 32 rear-db 32 rear-mc 65 facepull 45 upright 55 curl-bb 47 curl-ez 45 curl-db 44 curl-seat 42 curl-inc 36 curl-hammer 48 curl-cb 47 curl-hammer-cb 48 curl-preacher 42 curl-mc 57 tri-push 57 tri-rope 45 tri-uni 20 tri-ext-cb 42 tri-ext-sz 45 skull 45 squat 131 squat-front 105 squat-smith 125 squat-hack 150 legpress 168 legpress-seat 168 legpress-45 227 legext 100 legext-uni 55 rdl 118 rdl-smith 112 legcurl-sit 79 legcurl-lie 65 hipthrust 145 hipthrust-mc 140 abduct 100 calf-stand 130 calf-sit 80 calf-press 170 calf-45 210 crunch-mc 75 crunch-cb 65 curl-rev-cb 32'.split(' ').reduce((a, x, i, l) => (i % 2 ? a : [...a, [x, +l[i + 1]]]), []));

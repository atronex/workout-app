/* Neuigkeiten für Nutzer, neueste zuerst. Nur was man in der App merkt, kurz und ohne Technik, höchstens vier Punkte je Eintrag.
   v: Version, ab der es dabei ist; d: Datum; je Punkt [Titel, Erklärung]. Kleine Korrekturen brauchen keinen Eintrag. */
const NEWS = [
  { v: '27.1.2ab', d: '2027-01-02',
    de: [['Bewegte Bilder', 'Kniebeuge und „Katze und Kuh“ zeigen jetzt den ganzen Ablauf. Du findest sie unter Übungen bei Beweglichkeit und beim Aufwärmen.'], ['Pole Dance', 'Neues Bild mit einer weiblichen Figur.']],
    en: [['Moving pictures', 'The squat and “Cat and cow” now show the whole movement. You find them in Exercises under Mobility and in the warm-up.'], ['Pole dance', 'New picture with a female figure.']] },
  { v: '27.1.2z', d: '2027-01-02',
    de: [['Aufwärmen', 'Beim Start eines Trainings bekommst du passende Aufwärmübungen mit Bildern, Schritt für Schritt.'], ['Dehnen', 'Nach dem Training schlägt dir die App Dehnübungen für die trainierten Muskeln vor.'], ['Cardio im Plan', 'Beim Bearbeiten eines Plans fügst du mit „+ Cardio“ auch Laufband, Rad und Co. ein.'], ['Training ohne Plan', 'Freies Training, Cardio und Kalender gibt es jetzt auch ohne Plan.']],
    en: [['Warm-up', 'When you start a workout you get matching warm-up exercises with pictures, step by step.'], ['Stretching', 'After your workout the app suggests stretches for the muscles you trained.'], ['Cardio in your plan', 'When editing a plan, “+ Cardio” adds treadmill, bike and more.'], ['Training without a plan', 'Free workouts, cardio and the calendar now work without a plan too.']] },
  { v: '27.1.2y', d: '2027-01-02',
    de: [['Kalorien', 'Die App schätzt jetzt bei Cardio und Krafttraining, wie viel du verbrannt hast. Dafür braucht sie nur dein Gewicht.'], ['Cardio in der Übungsliste', 'Unter Übungen gibt es jetzt einen eigenen Reiter für Cardio. Neu dabei: Pole Dance und Air Bike.']],
    en: [['Calories', 'The app now estimates how much you burned in cardio and strength workouts. It only needs your weight.'], ['Cardio in the exercise list', 'Exercises now has its own tab for cardio. New: pole dance and air bike.']] },
  { v: '27.1.2x', d: '2027-01-02',
    de: [['Cardio', 'Laufband, Stairmaster, Rad, Laufen, Wandern und mehr: Tipp im Training auf das Herz neben dem Startknopf.'], ['Dein Cardio-Verlauf', 'Zeit, Distanz und Tempo findest du unter Fortschritt.']],
    en: [['Cardio', 'Treadmill, stairmaster, bike, running, hiking and more: tap the heart next to the start button on the Workout tab.'], ['Your cardio history', 'See time, distance and speed under Progress.']] },
  { v: '27.1.2v', d: '2027-01-02',
    de: [['Mehr Grundfarben', 'Sieben neue Töne und freie Farbwahl, im Profil unter Aussehen.'], ['Alle Ränge im Überblick', 'Unter Fortschritt siehst du jetzt jeden Rang und welches Gewicht du dafür brauchst.'], ['Flüssigere Bewegung', 'Reiter, Fenster und die Muskelfigur gleiten, statt zu springen.'], ['Zurück zum Training', 'Läuft ein Training, kommst du aus jedem anderen Reiter mit einem Tipp zurück.']],
    en: [['More base colours', 'Seven new shades plus your own colour, in your profile under Appearance.'], ['All ranks at a glance', 'Under Progress you can now see every rank and the weight it takes.'], ['Smoother motion', 'Tabs, sheets and the muscle figure glide instead of jumping.'], ['Back to workout', 'While a workout is running, one tap takes you back from any other tab.']] },
  { v: '27.1.2u', d: '2027-01-02',
    de: [['Deine Farben', 'Hell oder dunkel, Grundfarbe und Akzentfarbe stellst du im Profil ein.'], ['Tage wischen', 'Wisch im Training nach links oder rechts zum nächsten Tag.'], ['Neue Bilder', 'Die trainierten Muskeln leuchten in deiner Akzentfarbe.']],
    en: [['Your colours', 'Set light or dark, base colour and accent colour in your profile.'], ['Swipe between days', 'Swipe left or right on the Workout tab to get to the next day.'], ['New pictures', 'Trained muscles light up in your accent colour.']] },
  { v: '27.1.2s', d: '2027-01-02',
    de: [['Übungen verschieben', 'Übung gedrückt halten und an die neue Stelle ziehen, im Training und in den Plänen.'], ['Neue Leiste', 'Fahr mit dem Daumen über die Leiste unten, um den Reiter zu wechseln.']],
    en: [['Move exercises', 'Hold an exercise and drag it to its new place, in workouts and plans.'], ['New tab bar', 'Slide your thumb along the bar at the bottom to switch tabs.']] },
  { v: '27.1.2q', d: '2027-01-02',
    de: [['Ränge', 'Jeder Muskel hat jetzt einen Rang, von Bronze bis Diamant.'], ['Nach dem Training', 'Du siehst Zeit, Bestleistungen und deinen Rang von heute.']],
    en: [['Ranks', 'Every muscle now has a rank, from Bronze to Diamond.'], ['After your workout', 'See your time, personal bests and today’s rank.']] }
];

# Workout-Tracker

Persönlicher Gym-Tracker als Web-App, ohne Abo und ohne Konto. Trainingsdaten liegen nicht in diesem Repository, sondern nur im Browser des Geräts (oder im privaten Bereich des Claude-Kontos, wenn die App dort läuft).

| Datei | Inhalt |
|---|---|
| `logic.js` | Gewichtsvorschläge, 1RM, Auswertung, CSV-Import. Ohne Oberfläche, für eine spätere native App wiederverwendbar |
| `data.js` | Übungsbibliothek und Planvorlagen |
| `store.js` | Lokales Speichern und Zusammenführen mit dem Konto |
| `cloud.js`, `config.js` | Anmeldung und Abgleich über Firebase, Projektdaten |
| `app.js`, `style.css`, `index.html` | Oberfläche |
| `sw.js`, `manifest.webmanifest` | Offline-Betrieb und Home-Bildschirm |
| `news.js` | Neuigkeiten, die nach einem Update kurz erscheinen; bei jeder spürbaren Änderung oben ergänzen |
| `img/`, `images.js` | Gerenderte Bilder in zwei Ebenen: graues Grundbild und `-m` beziehungsweise `m0-f` für die Muskeln, die die App einfärbt; dazu die Tippflächen der Figur |
| `i18n.js` | Sprache der Oberfläche: deutscher Text als Schlüssel, englische Fassung daneben |
| `render/gear.js` | Leere Geräte für die Gewichtsgrafik; die Scheiben zeichnet die App darauf |
| `render/` | Der 3D-Baukasten dazu: Geräte und Posen in `scenes.js`, Figur in `styles.js`, rendern mit `python3 render/build.py` |
| `test/` | Tests: `node --test test/logic.test.js` |

## Online stellen mit GitHub Pages

Settings → Pages → Branch `main`, Ordner `/ (root)` → Save. Danach die Adresse in Safari öffnen und über Teilen → „Zum Home-Bildschirm“ installieren.

Version = Jahr.Monat.Tag, ab dem zweiten Upload des Tages mit b, c, d, z. B. `27.1.2c`, nach z mit aa, ab, ac. Bei jedem Upload in `version.js` und `sw.js` ändern. Die App zeigt sie oben rechts und meldet neue Versionen selbst.

## Firebase

Anmeldung mit E-Mail oder Google (Authentication) und Firestore als Speicher. Die Werte in `config.js` sind öffentlich, geschützt wird über diese Firestore-Regeln:

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /users/{uid}/data/{doc} {
      allow read, write: if request.auth != null && request.auth.uid == uid;
    }
  }
}
```

Unter Authentication → Settings → Authorized domains muss die Adresse der App stehen.

## Gewichtsvorschläge

- **Erst Wiederholungen, dann Gewicht:** Erreichen alle Sätze die Obergrenze, steigt das Gewicht um den kleinsten Schritt der Übung. Sonst ist das Ziel eine Wiederholung mehr.
- **Jedes Training mehr Gewicht:** Steigt, sobald alle Sätze die Untergrenze erreichen.
- Zweimal hintereinander unter der Untergrenze: 10 % leichter.
- **Ansteigende Sätze** (z. B. 20, 40, 50 kg): Die Aufbausätze bleiben gleich, gesteigert wird nur der Topsatz.
- Jede Variante einer Übung hat ihre eigene Historie.

## Ränge

Der Reiter Fortschritt zeigt je Muskel einen Rang (Bronze, Silber, Gold, Platin, Diamant mit je drei Abschnitten). Grundlage ist das geschätzte 1RM im Verhältnis zu groben Richtwerten (`STD` in `data.js`), umgerechnet auf Körpergewicht, Geschlecht und Alter (`expected` in `logic.js`). Körperdaten sind freiwillig und liegen im eigenen Dokument `body`.

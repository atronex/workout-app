# Workout-Tracker

Persönlicher Gym-Tracker als Web-App, ohne Abo und ohne Konto. Trainingsdaten liegen nicht in diesem Repository, sondern nur im Browser des Geräts (oder im privaten Bereich des Claude-Kontos, wenn die App dort läuft).

| Datei | Inhalt |
|---|---|
| `logic.js` | Gewichtsvorschläge, 1RM, Auswertung, CSV-Import. Ohne Oberfläche, für eine spätere native App wiederverwendbar |
| `data.js` | Übungsbibliothek und Planvorlagen |
| `store.js` | Speichern und Abgleich |
| `app.js`, `style.css`, `index.html` | Oberfläche |
| `sw.js`, `manifest.webmanifest` | Offline-Betrieb und Home-Bildschirm |
| `img/`, `images.js` | Gerenderte Bilder und Tippflächen der Figur |
| `render/` | Der 3D-Baukasten dazu: Geräte und Posen in `scenes.js`, Figur in `styles.js`, rendern mit `python3 render/build.py` |
| `test/` | Tests: `node --test test/logic.test.js` |

## Online stellen mit GitHub Pages

Settings → Pages → Branch `main`, Ordner `/ (root)` → Save. Danach die Adresse in Safari öffnen und über Teilen → „Zum Home-Bildschirm“ installieren.

Version = Jahr.Monat.Tag, ab dem zweiten Upload des Tages mit b, c, d, z. B. `27.1.2c`. Bei jedem Upload in `version.js` und `sw.js` ändern. Die App zeigt sie oben rechts und meldet neue Versionen selbst.

## Gewichtsvorschläge

- **Erst Wiederholungen, dann Gewicht:** Erreichen alle Sätze die Obergrenze, steigt das Gewicht um den kleinsten Schritt der Übung. Sonst ist das Ziel eine Wiederholung mehr.
- **Jedes Training mehr Gewicht:** Steigt, sobald alle Sätze die Untergrenze erreichen.
- Zweimal hintereinander unter der Untergrenze: 10 % leichter.
- **Ansteigende Sätze** (z. B. 20, 40, 50 kg): Die Aufbausätze bleiben gleich, gesteigert wird nur der Topsatz.
- Jede Variante einer Übung hat ihre eigene Historie.

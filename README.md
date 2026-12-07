# RajkoTowers

Magisches Karten-Solitär für Browser und Handy (installierbare Web-App / PWA).

**Spielen:** https://byz5swk9ms-ctrl.github.io/rajkotowers/

## Regeln
Räume alle 28 Karten der drei Türme ab. Eine offene Karte darf auf die Ablage, wenn sie um eins höher oder niedriger ist
(Ass ↔ König geht rundherum). Passt nichts, ziehst du vom Stapel. Zauber: Joker, Blitz, Mischen.

## Aufbau
- `index.html`, `css/`, `js/` – das komplette Spiel, kein Build-Schritt nötig
- `js/engine.js` – Spiellogik und Löser
- `js/levels.js` – 100 Level, alle garantiert lösbar (erzeugt mit `node tools/genlevels.mjs`)
- `sw.js` – Offline-Cache. **Bei jeder Änderung `VERSION` in `sw.js` erhöhen**, sonst sehen Handys die alte Version.
- `tools/make_assets.py` – erzeugt Hintergründe und App-Icons

## Lokal starten
```
python3 -m http.server 8000
```
und http://localhost:8000 öffnen.

# RajkoTowers

Magisches Karten-Solitär für Browser und Handy (installierbare Web-App / PWA).

**Spielen:** https://byz5swk9ms-ctrl.github.io/rajkotowers/

## Regeln
Räume alle 28 Karten der drei Türme ab. Eine offene Karte darf auf die Ablage, wenn sie um eins höher oder niedriger ist
(Ass ↔ König geht rundherum). Passt nichts, ziehst du vom Stapel.
Helfer (nur Einzelspieler): Joker, Blitz, Mischen, Zurück. Zum Start 3 von jeder Sorte, danach einen zufälligen für jedes neu geschaffte Level und für jedes alte mit mehr Sternen als vorher.

## Aufbau
- `index.html`, `css/`, `js/` – das komplette Spiel, kein Build-Schritt nötig
- `js/engine.js` – Spiellogik und Löser
- `js/levels.js` – 300 Level in 30 Welten, alle garantiert lösbar und verschieden (101 bis 300 mit `tools/addlevels.mjs` ergänzt; vorhandene Level nie ändern)
- `js/mppool.js` – 1.000 Kartenverteilungen für jede der 10 Multiplayer-Runden (`tools/genmp.mjs`)
- `js/gems.js` – Smaragde für Multiplayer-Siege (ab 1, 10, 25, 50, 100)
- `js/mp.js`, `js/match.js`, `js/net.js` – Multiplayer: Bildschirme, Match-Regeln, Firebase
- `js/victory.js` – Sieger-Animation im Multiplayer (jedes Bild hängt nur von der Zeit ab)
- `js/backup.js` – Spielstand sichern und mit dem persönlichen Code wiederherstellen, Geschenke des Admins annehmen
- `js/admin.js` – Admin-Bereich (Einstellungen, ganz unten): Spieler, Codes, Helfer schenken, Protokoll. Die Rechte stehen allein in `database.rules.json`. Das Konto liegt in Firebase, das Passwort gehört nie ins Repository.
- `js/vendor/firebase.js` – gebaut aus `tools/firebase-entry.js`
- `sw.js` – Offline-Cache. **Bei jeder Änderung `VERSION` in `sw.js` und `js/main.js` erhöhen**, sonst sehen Handys die alte Version.
- `tools/make_worlds.py` – zeichnet die Hintergründe und Turmspitzen der 30 Welten
- `tools/make_assets.py`, `tools/make_home.py` – erzeugen Hintergründe und App-Icons
- `tools/match.test.mjs` – Tests der Match-Regeln, `tools/mptest.cjs` – ganze Matches gegen den Firebase-Emulator (`watch`: auch Zuschauer, `leave`/`stop`: Verlassen, `final`: Finale beenden, `blip`: kurze Verbindungslücke)
- `tools/weektest.cjs` – Wochensieger der täglichen Challenge gegen den Firebase-Emulator
- `tools/savetest.cjs` – Sicherung, Handywechsel, Admin-Bereich und Datenbank-Regeln gegen den Firebase-Emulator
- `tools/uitest.cjs` – Level-Karte öffnet bei der aktuellen Welt, Zeit der täglichen Challenge, Tipps nur in Level 1, Anleitung
- `tools/soundtest.cjs` – misst, dass kein Klang schrill wird, auch nicht bei langen Kombos

## Lokal starten
```
python3 -m http.server 8000
```
und http://localhost:8000 öffnen.

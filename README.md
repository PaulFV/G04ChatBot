# G04ChatBot

Rotor, ein kleiner Roboter, läuft frei über den Bildschirm, bewegt sich wie im G04TradingBot, sagt Witze, coole Sprüche und Weisheiten und beantwortet Fragen im Chat. Läuft auf Handy, Tablet und Desktop und lässt sich als App installieren (PWA).

## Bedienung
- Einmal antippen: Rotor sagt etwas
- Zweimal antippen: mit Rotor reden; 💬: Chat
- ⚙️ Einstellungen: alles ein- und ausschalten (auch Rotor selbst), Pause zwischen Sprüchen, Sprüche-Sorten, eigene Sätze, eigene Antworten, Sicherung speichern/laden, alles löschen

Alle Daten bleiben im Browser (localStorage). Keine Cookies, kein Tracking.

## Starten
- Schnell ansehen: `index.html` doppelklicken (ohne Offline-Funktion)
- Als App: über GitHub Pages oder einen lokalen Webserver öffnen, z. B. `python -m http.server` im Ordner, dann http://localhost:8000

## Dateien
- `js/rotor-motion.js`: Bewegungen (aus G04TradingBot übernommen)
- `js/rotor.js`: Sprechblase, Sprüche, eigene Sätze, Antippen, Einstellungswerte
- `js/sayings.js`: die Sprüche
- `js/chat.js`: Chat mit eingebauten und eigenen Antworten
- `js/settings.js`: Einstellungsfenster
- `js/rotor-env.js`: Platzhalter für spätere Teile; `chatExtraSources` ist die Andockstelle für KI, Wikipedia, Kino, News
- `sw.js`, `manifest.webmanifest`, `icons/`: installierbare App. Bei jeder neuen Version `VERSION` in `sw.js` hochzählen.

© 2026 Paul FV · G04ChatBot

# G04 Rotor – Desktop-App für Windows

Rotor aus der Web-App G04ChatBot läuft frei auf dem Windows-Desktop, in einer Bildschirmecke über allen Fenstern.

- **Einstellungen:** Rechtsklick auf Rotor, oder Symbol im Infobereich der Taskleiste (unten rechts) → „Einstellungen …“
- Ecke (auch „Automatisch“: Rotor wandert alle 10 Minuten in eine andere Ecke), aktiv/aus, mit Windows starten
- Wann er kommt: immer da, oder alle X Minuten für Y Minuten, nur in einer Uhrzeit und an bestimmten Tagen
- Erinnerungen zu festen Uhrzeiten, Trink- und Bewegungs-Erinnerung
- Sprechblasen, Töne, Musik, Stimme, Sprüche-Sorten, eigene Sätze
- Einmal antippen: ein Spruch. Doppelklick: mit Rotor reden (Mikrofon, Antwort in der Blase, braucht das Gehirn).

Die Rotor-Teile (Figur, Bewegungen, Sprüche, Töne) kommen aus der Web-App (`../js`, `../css`, `../index.html`);
`copy-web.mjs` holt sie vor dem Start und vor dem Bauen.

## Starten und bauen

```
npm install
npm start          # zum Ausprobieren
npm run dist       # Windows-Installer und portable .exe in dist/
```

Der Installer wird bei jeder Änderung automatisch von GitHub gebaut (`.github/workflows/desktop.yml`)
und unter Releases als „Desktop-Rotor“ bereitgestellt.

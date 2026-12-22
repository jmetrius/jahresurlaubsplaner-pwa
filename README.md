# Jahresurlaub-Planer

[![GitHub Pages](https://github.com/jmetrius/jahresurlaubsplaner-pwa/actions/workflows/pages.yml/badge.svg)](https://github.com/jmetrius/jahresurlaubsplaner-pwa/actions/workflows/pages.yml)
[![Lizenz: MIT](https://img.shields.io/badge/Lizenz-MIT-blue.svg)](LICENSE)

**Web-App:** <https://jmetrius.github.io/jahresurlaubsplaner-pwa/>

![Screenshot des Jahresurlaub-Planers](docs/screenshot.jpg)

Jahresurlaubsplaner als installierbare PWA: Urlaubstage per Klick planen, gesetzliche
Feiertage und Schulferien deutscher Bundesländer im Blick behalten, Planung als ICS oder PDF
exportieren. Alles läuft lokal im Browser, ohne Konto und ohne Backend.

## Als App installieren

Die Web-App lässt sich im Browser installieren und startet danach im eigenen Fenster:

- **Chrome/Edge am PC:** Seite öffnen, in der Adressleiste auf das Installationssymbol klicken (oder Menü → „App installieren“ → „Installieren“).
- **Android (Chrome):** Seite öffnen, Menü (⋮) → „App installieren“ → „Installieren“. Bei der Termux-Version heißt der Eintrag „Zum Startbildschirm hinzufügen“.
- **iPhone/iPad (Safari):** Teilen-Symbol → „Zum Home-Bildschirm“ → „Hinzufügen“.

Nach dem ersten Laden funktioniert die App auch offline; die Feiertagsdaten werden bei jedem Start aktualisiert, sofern Internet verfügbar ist.

## Funktionen

- Jahreskalender für Vorjahr, aktuelles Jahr und die nächsten zwei Jahre
- Hauptbundesland für Feiertage und Urlaubszählung, zusätzlich Schulferien für bis zu vier Bundesländer
- Resturlaub wird sofort berechnet; Wochenenden und Feiertage zählen nicht
- ICS-Export (zusammenhängende Urlaubstage werden ein mehrtägiger Termin) und PDF/Druck (A4 quer)
- Planung wird im Browser gespeichert (`localStorage`)
- Offline-fähig nach dem ersten Laden

## Daten

Feiertage und Schulferien kommen bei jedem Start von der
[OpenHolidays API](https://www.openholidaysapi.org/) und werden lokal zwischengespeichert.
Es gibt keinen eingebauten Datensatz: Ohne Internet und ohne Cache bleiben Feiertage und
Ferien leer, die Planung funktioniert trotzdem. Berücksichtigt wird die Landesebene, keine
kommunalen Sonderregeln.

## Entwicklung

Voraussetzung: Node.js 22 oder neuer.

```bash
npm install
npm run dev      # Entwicklungsserver
npm test         # Tests
npm run build    # Produktions-Build nach dist/
```

## Termux (Android)

```bash
npm run bundle:termux
```

erzeugt `releases/jahresurlaub-termux.tar.gz`. Auf dem Smartphone entpacken und
`bash ~/jahresurlaub-termux/start.sh` ausführen; die App läuft dann unter
`http://localhost:8080/`. Details stehen in [`termux/README.txt`](termux/README.txt).

Die GitHub-Pages-Version und die Termux-Version haben getrennte Speicher; eine Planung wird
nicht zwischen ihnen synchronisiert.

## Lizenz

MIT – siehe [LICENSE](LICENSE).

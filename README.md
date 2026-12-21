# Jahresurlaub-Planer

[![GitHub Pages](https://github.com/jmetrius/jahresurlaubsplaner-pwa/actions/workflows/pages.yml/badge.svg)](https://github.com/jmetrius/jahresurlaubsplaner-pwa/actions/workflows/pages.yml)
[![Lizenz: MIT](https://img.shields.io/badge/Lizenz-MIT-blue.svg)](LICENSE)

**Web-App:** <https://jmetrius.github.io/jahresurlaubsplaner-pwa/>

![Screenshot des Jahresurlaub-Planers](docs/screenshot.jpg)

Ein einfacher Jahresurlaubsplaner für den Browser. Der Kalender zeigt gesetzliche
Feiertage des Hauptbundeslands und Schulferien für bis zu vier frei wählbare Bundesländer.
Urlaubstage werden per Klick markiert, der Resturlaub wird sofort berechnet. Die Planung
lässt sich als ICS-Kalender exportieren und als PDF speichern bzw. drucken.

Feiertage und Schulferien werden bei jedem Start über die OpenHolidays API geladen und
lokal zwischengespeichert. Es gibt **keinen fest eingebauten Offline-Datensatz**.

Die App ist eine installierbare **PWA** und kann über **Termux** direkt auf einem
Android-Smartphone ausgeführt werden – ohne APK, Android-SDK oder Node.js auf dem Handy.

## Direkt im Browser nutzen

Die PWA ist über GitHub Pages erreichbar: <https://jmetrius.github.io/jahresurlaubsplaner-pwa/>.
Dort kannst du die Planung direkt im Browser nutzen oder die App installieren
(z. B. in Chrome über das Menü **„App installieren“**).

> **Hinweis:** Die Pages-Version und die Termux-Version unter `http://localhost:8080/`
> sind getrennte Apps mit getrenntem Browser-Speicher. Eine Planung wird nicht zwischen
> ihnen synchronisiert. Bei GitHub Pages kommen die App-Dateien vom Server und der
> Service Worker sorgt nach dem ersten Laden für den Offline-Start.

## Starten am PC

Voraussetzung: Node.js 22 oder neuer.

```bash
npm install
npm run dev
```

Danach die von Vite ausgegebene Adresse im Browser öffnen (standardmäßig
`http://localhost:5173`). Hinweis: Der Service Worker (Offline-Cache) ist nur im
Produktions-Build aktiv, nicht im Entwicklungsmodus.

Für einen Produktions-Build:

```bash
npm run build
npm run preview
```

## Funktionen

- Jahreskalender mit Monatsansicht, Wochen starten am Montag
- Immer auswählbar: **Vorjahr, aktuelles Jahr und die nächsten zwei Jahre** (2026 also 2025–2028)
- **Hauptbundesland** beim ersten Start wählbar (alle 16 Bundesländer), danach in der Kopfzeile änderbar
- **Bis zu 4 Ferien-Bundesländer** zusätzlich wählbar; jedes erhält eine eigene Farbe (Bernstein, Petrol, Violett, Orange)
- Urlaubstage pro Jahr einstellbar (0–366, Standard 30)
- Klick auf einen Arbeitstag markiert bzw. entfernt einen Urlaubstag
- Wochenenden und gesetzliche Feiertage des Hauptbundeslands sind nicht auswählbar und zählen nicht
- Schulferientage sind mit farbigen Balken markiert; Arbeitstage in den Ferien können normal als Urlaub genutzt werden
- Übersicht mit Anspruch, verplanten und verbleibenden Tagen; Überschreitung wird rot angezeigt
- Feiertage des Hauptbundeslands und Schulferien aller Ferienländer werden mit Namen unter jedem Monat aufgeführt
- Planung wird lokal im Browser gespeichert (`localStorage`)
- **ICS-Export:** direkt aufeinanderfolgende Urlaubstage werden als ein mehrtägiger ganztägiger Termin exportiert (für Outlook, Google Kalender, Apple Kalender); Freitag + Montag oder Tage mit Feiertag dazwischen bleiben getrennte Termine
- **PDF/Drucken:** druckfertige A4-Quer-Ansicht über den Browser-Druckdialog („Als PDF speichern“)
- **Automatische Aktualisierung:** Feiertage des Hauptbundeslands und Schulferien der Ferienländer werden bei jedem Programmstart im Hintergrund über die OpenHolidays API abgerufen
- **PWA:** installierbar mit Homescreen-Icon, startet im Standalone-Modus und läuft nach dem ersten Laden offline

## Hauptbundesland und Ferien-Bundesländer

- Das **Hauptbundesland** bestimmt, welche Tage als gesetzliche Feiertage gelten und damit die Urlaubszählung.
- Zusätzlich lassen sich **bis zu vier Ferien-Bundesländer** auswählen. Deren Schulferien werden parallel markiert, mit Farbe, Kurzzeichen und Namen in Monatsliste, Legende und Ausdruck. Theoretisch können auch null Ferienländer gewählt werden.
- **Feiertage anderer Ferienländer** werden nicht als arbeitsfrei gewertet. Schulferien machen einen Tag nie zum Feiertag.
- Beim ersten Einrichten wird das Hauptbundesland automatisch als erstes Ferienland übernommen. Beim Wechsel des Hauptbundeslands wird es in der Ferienauswahl ersetzt, sofern es dort enthalten war; ansonsten wird das neue Hauptland hinzugefügt, wenn noch Platz ist.
- Hinzufügen oder Entfernen von Ferienländern verändert keine markierten Urlaubstage. Ein Wechsel des Hauptbundeslands entfernt nur markierte Tage, die dort Feiertage sind (mit Hinweis).
- Die bisherige Planung aus Version 1 (ein Bundesland) wird automatisch übernommen: Das alte Bundesland wird Hauptbundesland und erstes Ferienland.

## Automatische Feiertags-Aktualisierung

Bei **jedem Start** der App werden die benötigten Daten automatisch von
`https://openholidaysapi.org` geladen:

- `PublicHolidays` – nur für das Hauptbundesland
- `SchoolHolidays` – für jedes ausgewählte Ferien-Bundesland
- Zeitraum: immer Vorjahr, aktuelles Jahr und die nächsten zwei Jahre (4 Jahre)
- Die API erlaubt höchstens 1095 Tage pro Anfrage; der Abruf erfolgt daher automatisch in Fenstern von höchstens drei Kalenderjahren (z. B. 2025–2027 und 2028).

Es gibt **keinen mitgelieferten Feiertags-/Feriendatensatz**. Die App startet sofort; der
Abruf läuft im Hintergrund. Nach erfolgreichem Abruf werden die Daten im `localStorage`
unter `jahresurlaub-planer:holidays:v1` zwischengespeichert (Format Version 2: Feiertage
und Schulferien je Bundesland getrennt). Ein alter Cache im Format Version 1 wird
automatisch migriert.

Schlägt ein Abruf fehl (z. B. offline), werden die zuletzt erfolgreich geladenen Daten
aus dem Cache verwendet. Ist für ein Bundesland noch nichts gespeichert, bleiben dessen
Feiertage und Schulferien leer; die App weist darauf hin. Die Urlaubsplanung selbst
funktioniert weiterhin. Der Status wird in der Einstellungsleiste angezeigt
(„Feiertage und Schulferien werden aktualisiert …“, „Daten automatisch aktualisiert am …“,
„Datenstand … (zwischengespeichert)“ bzw. „Offline – …“).

### Hinweise zur Datenqualität

- Feiertage und Schulferien werden auf **Landesebene** berücksichtigt. Kommunale Sonderregelungen
  (z. B. Mariä Himmelfahrt nur in Teilen Bayerns, Friedensfest nur in Augsburg) sind
  nicht gesondert abgebildet.
- Die Daten stammen ausschließlich von der OpenHolidays API; Datenstand und Quelle werden
  in App und Ausdruck angezeigt.
- Nicht jede API-Antwort ist für zukünftige Jahre bereits vollständig (z. B. noch nicht
  veröffentlichte Ferientermine). Die App zeigt die Jahre unabhängig davon immer an.

## PWA auf dem Android-Smartphone mit Termux

### 1. Termux-Paket bauen

```bash
npm run bundle:termux
```

Das erzeugt:

```text
releases/jahresurlaub-termux.tar.gz
releases/jahresurlaub-termux/
├── dist/           # fertige PWA (HTML, JS, CSS, Icons, Manifest, Service Worker)
├── serve.py        # lokaler Python-Server (nur Standardbibliothek)
├── start.sh        # startet Server bei Bedarf und öffnet http://localhost:8080/
├── stop.sh         # beendet den Server
├── README.txt      # ausführliche Anleitung für das Smartphone
└── VERSION.txt
```

### 2. Auf dem Smartphone einrichten

1. **Termux** installieren (empfohlen: F-Droid-Version) und öffnen:
   ```bash
   pkg update
   pkg install python
   termux-setup-storage
   ```
2. `jahresurlaub-termux.tar.gz` auf das Smartphone kopieren, z. B. nach „Download“.
3. In Termux entpacken und starten:
   ```bash
   tar -xzf ~/storage/downloads/jahresurlaub-termux.tar.gz -C ~
   bash ~/jahresurlaub-termux/start.sh
   ```
4. In Chrome öffnet sich `http://localhost:8080/`. Über das Chrome-Menü
   **„App installieren“** bzw. **„Zum Startbildschirm hinzufügen“** installieren.
5. Die App erscheint als „Jahresurlaub“ auf dem Startbildschirm und startet im
   eigenen Fenster.

**Wichtig:**

- Immer `http://localhost:8080/` verwenden (nicht `127.0.0.1` und keinen anderen
  Port), sonst werden App-Installation, Cache und gespeicherte Planung nicht gefunden.
- Nach dem ersten vollständigen Laden speichert der Service Worker die App-Dateien.
  Die installierte App startet danach auch dann, wenn der Termux-Server nicht läuft.
  Für die Feiertags- und Feriendaten wird beim Start Internet benötigt; nach einem
  erfolgreichen Abruf stehen sie offline aus dem lokalen Cache zur Verfügung. Ohne
  Internet und ohne Cache bleiben Feiertage und Schulferien leer (mit Hinweis).
- Beim Aktualisieren der App das neue Archiv entpacken und die App einmal mit
  laufendem Server öffnen; der Service Worker lädt die neue Version automatisch nach.
- Beim Löschen der Chrome-Website-Daten für `http://localhost:8080` wird auch die
  gespeicherte Urlaubsplanung entfernt. Es gibt keine Cloud-Sicherung.

### 3. Termux-Paket am PC testen

```bash
cd releases/jahresurlaub-termux
python3 serve.py
# im Browser: http://localhost:8080/
```

`start.sh` lässt sich auf Linux ebenso mit `bash start.sh` starten; ohne
`termux-open-url` wird die Adresse nur ausgegeben. Stoppen mit `bash stop.sh`.

## Tests

```bash
npm test
```

Die Vitest-Tests decken Datumslogik, Feiertags-/Ferienzugriff, Urlaubsberechnung,
Speicherung, ICS-Erzeugung sowie die automatische API-Aktualisierung und Cache-
Validierung ab.

Der PWA-Build wird mit `npm run build` bzw. `npm run bundle:termux` geprüft:
Manifest, Icons und Service Worker werden erzeugt. Für den Offline-Test den
Produktions-Build über `npm run preview` oder `serve.py` öffnen, die App einmal
vollständig laden, dann offline schalten und neu laden.

## Projektaufbau

```text
├── .github/workflows/
│   └── pages.yml              # Tests, Build und Deployment auf GitHub Pages
├── docs/
│   └── screenshot.jpg
├── LICENSE
├── index.html
├── public/
│   ├── favicon.svg
│   └── icons/                 # PWA-Icons (192, 512, maskierbar, Apple-Touch)
├── scripts/
│   └── build-termux-bundle.mjs
├── termux/
│   ├── serve.py
│   ├── start.sh
│   ├── stop.sh
│   └── README.txt
├── releases/                  # generiert durch npm run bundle:termux
└── src/
    ├── main.tsx
    ├── App.tsx
    ├── types.ts
    ├── styles.css
    ├── print.css
    ├── components/            # Onboarding, Einstellungen, Übersicht, Kalender, Druckansicht, Dialoge
    ├── hooks/                 # useHolidayData: automatische Aktualisierung + Cache
    └── lib/                   # Datum, Feiertage, Urlaub, Speicherung, ICS, Holiday-Sync (+ Tests)
```

## Bewusst nicht enthalten

- Mitgelieferter Offline-Datensatz für Feiertage oder Schulferien
- Übertrag von Resturlaub aus dem Vorjahr
- Halbe Urlaubstage
- Vorschläge für Brückentage
- CSV-Export oder JSON-Backup
- Gemeindegenauer Feiertagskalender
- Cloud-Speicherung oder Mehrbenutzerbetrieb

## Lizenz

MIT – siehe [LICENSE](LICENSE).

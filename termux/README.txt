Jahresurlaub-Planer – PWA für Termux auf Android
=================================================

Dieses Paket enthält die fertige PWA (Ordner "dist") und einen kleinen
lokalen Server. Damit kannst du die App auf deinem Android-Smartphone in
Chrome installieren – ohne APK, ohne Android-SDK und ohne Node.js.

Voraussetzungen
---------------
- Termux (empfohlen: Version aus F-Droid, nicht aus dem Play Store)
- Chrome auf dem Smartphone
- Internet nur für die automatische Aktualisierung der Feiertage;
  die App selbst läuft lokal.


1. Einmalige Einrichtung in Termux
----------------------------------
Termux öffnen und eingeben:

    pkg update
    pkg install python
    termux-setup-storage

Beim Speicherzugriff die Berechtigung bestätigen.

Dieses Archiv (jahresurlaub-termux.tar.gz) auf das Smartphone kopieren,
z. B. in den Ordner "Download". Danach in Termux entpacken:

    tar -xzf ~/storage/downloads/jahresurlaub-termux.tar.gz -C ~

Falls das Archiv woanders liegt, den Pfad entsprechend anpassen.
Es entsteht der Ordner ~/jahresurlaub-termux.


2. App starten
--------------
    bash ~/jahresurlaub-termux/start.sh

Der Server startet im Hintergrund und die Adresse

    http://localhost:8080/

wird im Standardbrowser geöffnet. Falls dort nicht Chrome erscheint,
die Adresse kopieren und in Chrome öffnen.

Wichtig: Immer "localhost" verwenden, nicht "127.0.0.1". Nur unter
http://localhost:8080/ bleiben App-Installation, Offline-Cache und
gespeicherte Planung zusammen.


3. Als App installieren (PWA)
-----------------------------
In Chrome auf http://localhost:8080/:

- Chrome-Menü (drei Punkte) öffnen
- "App installieren" bzw. "Zum Startbildschirm hinzufügen" wählen
- "Installieren" bestätigen

Danach erscheint "Jahresurlaub" mit App-Icon auf dem Startbildschirm.
Die App startet im eigenen Fenster (ohne Adressleiste).

Nach dem ersten vollständigen Laden speichert der Service Worker die
App-Dateien offline. Die installierte App startet danach auch dann,
wenn der Termux-Server nicht mehr läuft.

Hinweis: Wenn die App nach dem Installieren zum ersten Mal geöffnet
wird, sollte der Termux-Server noch laufen, bis die Seite vollständig
geladen ist. Erst dann ist der Offline-Cache vollständig.


4. Server stoppen / erneut starten
----------------------------------
Server stoppen:

    bash ~/jahresurlaub-termux/stop.sh

Server erneut starten (z. B. für ein App-Update):

    bash ~/jahresurlaub-termux/start.sh

Die Feiertags- und Feriendaten werden bei jedem Start der App automatisch
über die OpenHolidays API für das Vorjahr, das aktuelle Jahr und die
nächsten zwei Jahre geladen, sofern eine Internetverbindung besteht. Es
gibt keinen mitgelieferten Offline-Datensatz. Nach erfolgreichem Abruf
werden die Daten lokal zwischengespeichert und stehen danach auch offline
zur Verfügung. Ohne Internet und ohne Cache bleiben Feiertage und
Schulferien leer; die App zeigt einen Hinweis. Der Server in Termux ist
für die Daten nicht zuständig.


5. App aktualisieren
--------------------
Neues Archiv auf das Smartphone kopieren, dann in Termux:

    bash ~/jahresurlaub-termux/stop.sh
    rm -rf ~/jahresurlaub-termux
    tar -xzf ~/storage/downloads/jahresurlaub-termux.tar.gz -C ~
    bash ~/jahresurlaub-termux/start.sh

Danach die App einmal mit laufendem Server öffnen. Der Service Worker
lädt die neue Version automatisch nach (ggf. die App einmal schließen
und neu öffnen).


6. Wichtige Hinweise
--------------------
- Deine Urlaubsplanung wird nur lokal im Browser (Chrome) gespeichert.
  Wenn du in Chrome die Website-Daten für http://localhost:8080 löschst
  oder die App deinstallierst und die Daten entfernst, ist die Planung
  weg. Es gibt keine Cloud-Sicherung.
- Der Server lauscht nur auf 127.0.0.1 (localhost) und ist nicht aus dem
  WLAN erreichbar.
- ICS-Export und "PDF / Drucken" funktionieren über Chrome (ICS als
  Download, PDF über "Als PDF speichern" im Druckdialog).
- Feiertage richten sich nach dem Hauptbundesland; Schulferien können
  für bis zu vier Bundesländer gleichzeitig markiert werden. Kommunale
  Sonderregelungen sind nicht abgebildet.


7. Fehlerbehebung
-----------------
"Python fehlt":
    pkg install python

"Server konnte nicht gestartet werden":
    Protokoll ansehen: cat ~/jahresurlaub-termux/server.log
    Häufigste Ursache: Port 8080 ist bereits belegt. Prüfe mit
    bash ~/jahresurlaub-termux/stop.sh, ob ein alter Server läuft.

Chrome zeigt keine Installationsoption:
    Prüfen, ob die Seite wirklich unter http://localhost:8080/ geöffnet
    ist (nicht https, nicht 127.0.0.1). Seite einmal neu laden.

App startet nicht mehr ohne Termux-Server:
    Einmal bash ~/jahresurlaub-termux/start.sh ausführen und die App mit
    laufendem Server öffnen, damit der Offline-Cache aktualisiert wird.

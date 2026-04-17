# ShelfSpace

Moderne Web-App fuer eine persoenliche EPUB-Bibliothek mit integriertem Browser-Reader. Die Anwendung basiert auf Next.js, speichert EPUB-Dateien lokal im Dateisystem und verwaltet Metadaten sowie Lesefortschritt in einer JSON-Datei.

## Features

- EPUB-Upload per Drag-and-Drop oder Dateiauswahl
- Lokale Speicherung von Dateien, Covers und Metadaten
- Automatische Extraktion von Titel, Autor, Beschreibung und Cover
- Bibliotheksansicht mit Suche, Sortierung und Loeschfunktion
- Integrierter Reader mit Kapitelverzeichnis, Navigation, Fortschritt, Leseposition und Themes
- Responsive UI fuer Desktop, Tablet und Smartphone

## Projektstruktur

```text
epub/
|- data/                    # Wird zur Laufzeit erzeugt, enthaelt books.json
|- storage/
|  |- books/                # Gespeicherte EPUB-Dateien
|  |- covers/               # Extrahierte Coverbilder
|- src/
|  |- app/
|  |  |- api/books/...      # Next.js API-Routen fuer Upload, Datei, Cover, Progress
|  |  |- book/[id]/page.tsx # Reader-Seite
|  |  |- page.tsx           # Bibliotheksseite
|  |- components/
|  |  |- library/           # Upload, Suche, Kartenlayout
|  |  |- reader/            # EPUB-Reader und TOC
|  |- lib/
|  |  |- books.ts           # Persistenz und CRUD
|  |  |- epub-metadata.ts   # EPUB-Metadaten- und Cover-Extraktion
```

## Installation

```bash
npm install
```

## Entwicklung starten

```bash
npm run dev
```

Danach ist die App standardmaessig unter `http://localhost:3000` erreichbar.

## Produktion bauen

```bash
npm run build
npm run start
```

## Umsetzung kurz erklaert

### Metadaten

Beim Upload liest die API die EPUB-Datei serverseitig mit `jszip`. Aus `META-INF/container.xml` wird die OPF-Datei ermittelt, anschliessend werden mit `fast-xml-parser` die Metadaten aus dem Package gelesen. Titel, Autor und Beschreibung werden dabei direkt aus dem EPUB uebernommen, bei fehlenden Angaben greifen Fallbacks.

### Cover

Falls das EPUB ein eingebettetes Cover referenziert, wird das Bild extrahiert und unter `storage/covers/` gespeichert. Wenn kein Cover vorhanden ist, liefert die Cover-Route automatisch ein generiertes SVG-Platzhalterbild zurueck.

### Reader

Der Reader nutzt `epub.js`, rendert das Buch direkt im Browser und stellt TOC, Kapitelnavigation, Fortschrittsanzeige, Schriftgroesse sowie Hell-, Dunkel- und Sepia-Modus bereit. Die aktuelle Leseposition wird pro Buch ueber eine API-Route gespeichert und in `data/books.json` persistiert.

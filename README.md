# Puzzle Games

Puzzle Games soll verschiedene Rätselspiele als statische Website auf GitHub Pages bereitstellen. Die erste Version implementiert Binairo ohne Backend.

## Aktueller Stand

- Die [Spezifikation](docs/spec.md) und der [Implementierungsplan](docs/plan.md) sind abgenommen.
- T-1 ist umgesetzt: Die Projektgrundlagen mit Vite, TypeScript, Vitest und einer minimalen deutschen Anwendungs-Hülle stehen.
- T-2 ist umgesetzt: Domänenmodell, Spielzustand, alle 25 Feldformate sowie Adjazenz-, Anzahl- und Abschlussprüfung sind als reine TypeScript-Logik verfügbar.
- T-3 ist umgesetzt: Ein build-seitiger Solver prüft Eindeutigkeit mit Lösungslimit; ein wiederverwendbarer logischer Solver liefert erklärte Zwangszüge mit Basis- und fortgeschrittenen Techniken.
- T-4 ist umgesetzt: Ein deterministischer Generator erzeugt und validiert Rätsel; die Schwierigkeitsmetriken sind für 6×6, 6×8 und 14×14 in allen drei Stufen kalibriert.
- T-5 ist umgesetzt: 750 deterministisch erzeugte und validierte Rätsel liegen als versionierte JSON-Dateien unter `public/catalog/`; öffentliche Daten enthalten keine Lösungen.
- T-6 ist umgesetzt: Die deterministische Daily-Auswahl leitet Berliner Kalenderdatum, Format, Schwierigkeit und stabile Katalog-ID inklusive DST-Wechseln ab.
- T-7 ist umgesetzt: Die deutsche App-Shell bietet alle 25 Formate als responsive Darstellung, unterscheidbare Vorgaben sowie System- und manuelle Themes.
- T-8 ist umgesetzt: Der Spiel-Controller bietet Eingabezyklus, gesperrte Vorgaben, verzögerte Konflikte und eine Abschlussmeldung.
- T-9 ist umgesetzt: Das Freie Spiel lädt und validiert alle 75 Kataloggruppen, wählt deterministisch testbar ohne direkte Wiederholung und meldet Lade-, Leer- und Fehlerzustände auf Deutsch.
- T-10 ist umgesetzt: Das Freie Spiel bietet wiederholbares Undo, Reset, Zugzählung und eine aktive Spielzeit, die bei ausgeblendeter oder verlassener Seite pausiert. Schnelle Mehrfachklicks auf dasselbe Feld mit höchstens 500 ms Abstand zählen als ein Zug und gemeinsamer Undo-Schritt. Der Reset erfordert eine Inline-Bestätigung mit Abbruchmöglichkeit.
- T-11 ist umgesetzt: Unbegrenzte logische Hinweise markieren Ziel und Symbol ohne automatisches Ausfüllen, jeder Abruf wird gezählt, und der Abschluss zeigt Zeit, Züge und Hinweise mit einer Reduced-Motion-fähigen CSS-Animation.
- T-12 ist umgesetzt: Ein eigener Tagesrätsel-Modus lädt die datumsabhängige ID ohne Format- oder Schwierigkeitsauswahl, wechselt DST-sicher um Berliner Mitternacht und hält abgeschlossene Daten über Moduswechsel sichtbar.
- T-13 ist umgesetzt: IndexedDB speichert Theme, letzte Free-Game-Auswahl sowie Free- und Daily-Fortschritte mit Historie, Zählern und aktiver Timer-Zeit. Validierte Snapshots, Legacy-Migration und deutsche Fehler bei korrupten Daten ermöglichen eine sichere Wiederaufnahme.
- T-14 ist als PR #14 (Merge `8b019a1`) gemergt: Tastaturnavigation, native Button-Semantik, Fokus-/Kontrasttests, responsive Mobile-Ansicht, In-place-Zellaktualisierung und Live-Eingabeansagen sind umgesetzt.
- **Offene manuelle RestChecks zu T-14:** Bestätigt sind Tastatur unter Linux, mobile Layouts in Simulation sowie mit Firefox/Chrome auf Android, Orca 51.2 mit Firefox 162.0.2 unter Fedora 45 und VoiceOver auf iPhone 17 mit iOS 27.3.1/Safari für Felder und sofortige Eingabeansagen. Offen sind der übrige Orca-Zentralablauf, weitere VoiceOver-, Browser- und Geräte-Checks; NVDA ist bis nach der Windows-Reparatur ans Ende verschoben, macOS/iPad sind nicht testbar. Details stehen im [Accessibility-Audit](docs/accessibility.md).
- T-15 ist lokal umgesetzt: 27 Playwright-E2E-Tests prüfen Free Game, Daily, Eingabe, Tastatur, Debounce, Undo/Reset, Hinweise, Persistenz, Abschluss und mobile Raster in Chromium, Firefox und WebKit. `npm run test:e2e` verwendet den Produktions-Build und einen Staticserver ausschließlich auf `127.0.0.1`; die CI-Integration erfolgt über den Checks-Workflow in T-16.
- T-16 ist als PR #19 (Merge `ab06ad3`) gemergt und auf GitHub Pages veröffentlicht: Der `checks`-Job prüft Pull Requests und Pushes auf `main` mit `contents: read`, `npm run check` und allen Playwright-Tests. Der separate `pages`-Job läuft erst nach erfolgreichen Checks bei einem Push auf `main`, baut mit `npm run build:pages` und der Base `/puzzle-games/` und veröffentlicht über GitHub Pages. Der `main`-Lauf `53269450886` hat beide Jobs erfolgreich abgeschlossen. Unter [elvith-de.github.io/puzzle-games](https://elvith-de.github.io/puzzle-games/) laden HTML, JavaScript und der Katalog mit 750 Rätseln in 75 Gruppen; die öffentliche HTTP-Prüfung und der Browseraufruf des Nutzers sind erfolgreich.

## Technik

- Node.js `>=22.12.0` und npm
- TypeScript mit strikter Typprüfung
- Vite als Build-Werkzeug
- Vitest für Unit-Tests in der Node-Umgebung
- Playwright für browserübergreifende E2E-Tests
- Kein UI-Framework, kein Backend, kein Tracking und keine externen Laufzeitdienste

Der Workflow `.github/workflows/checks.yml` führt bei Pull Requests und Pushes auf `main` die Unit-Tests, den Build, die Katalog-Freshness und alle Playwright-Tests aus. Erst nach einem erfolgreichen `checks`-Job bei einem Push auf `main` veröffentlicht der separate `pages`-Job den Pages-Build unter [elvith-de.github.io/puzzle-games](https://elvith-de.github.io/puzzle-games/). Pull Requests erhalten keine Pages- oder ID-Token-Rechte.

## Installation und Start

```bash
npm install
npm run dev
```

Der Dev-Server ist ausschließlich an `127.0.0.1` auf Port `5173` gebunden: [lokaler Dev-Server](http://127.0.0.1:5173).

Für die E2E-Tests nach `npm ci` einmalig die Browser installieren und danach die Suite starten:

```bash
npx playwright install --with-deps chromium firefox webkit
npm run test:e2e
```

Der E2E-Befehl erzeugt den Produktions-Build, serviert `dist/` über einen Node-Staticserver auf `127.0.0.1:5173` und beendet den Server anschließend. Die Browser liegen standardmäßig im benutzereigenen Playwright-Cache außerhalb des Repositories; ein zusätzliches Cache-Volume ist derzeit nicht eingerichtet.

Für den Pages-Pfad wird ein eigener Build erzeugt und derselbe Loopback-Server mit Base-Pfad gestartet:

```bash
npm run build:pages
E2E_BASE_PATH=/puzzle-games node tools/e2e-server.mjs
```

Die Seite ist dann unter [127.0.0.1:5173/puzzle-games](http://127.0.0.1:5173/puzzle-games/) erreichbar; den Server nach dem Smoke-Test beenden. `npm run build` bleibt der Root-Build für die vorhandene E2E-Suite, `npm run build:pages` ist für GitHub Pages vorgesehen.

## Skripte

| Befehl | Zweck |
| --- | --- |
| `npm run dev` | Dev-Server auf `127.0.0.1:5173` starten |
| `npm run build` | Produktions-Build mit Root-Base nach `dist/` erzeugen |
| `npm run build:pages` | Pages-Build mit Base `/puzzle-games/` nach `dist/` erzeugen |
| `npm run preview` | Gebauten Stand auf `127.0.0.1:4173` prüfen |
| `npm test` | Unit-Tests einmalig ausführen |
| `npm run test:watch` | Unit-Tests im Watch-Modus ausführen |
| `npm run test:e2e` | Produktions-Build und 27 Playwright-Tests in Chromium, Firefox und WebKit ausführen |
| `npm run typecheck` | TypeScript ohne Ausgabedateien prüfen |
| `npm run generate:catalog` | Alle 750 Rätsel und JSON-Dateien deterministisch neu erzeugen |
| `npm run check:catalog` | Generierten Katalog erneut erzeugen und byteweise auf Aktualität prüfen |
| `npm run check` | Typecheck, Tests, Produktions-Build und Katalog-Freshness ausführen |

Die Dateien unter `public/catalog/` werden ausschließlich mit `npm run generate:catalog` erzeugt und niemals manuell bearbeitet. Der Freshness-Check meldet fehlende, veränderte und zusätzliche JSON-Dateien.

## Projektstruktur

```text
index.html              Einstiegspunkt der Website
public/catalog/         Generierter Katalog: Index und 75 Gruppendateien
src/app.ts              Kleine, testbare Anwendungsdaten
src/main.ts             DOM-Einstiegspunkt
src/game/types.ts       Feld-, Rätsel- und Konflikttypen
src/game/rules.ts       Formate, Linienzugriff und Regel-Engine
src/game/state.ts       Spielzustand, Historie, Undo, Reset und Hinweise
src/game/progress.ts    Validierte Spielstands-Snapshots und Restore
src/game/settings.ts    Gemeinsame Theme-Typen
src/game/active-timer.ts Aktive Spielzeit, Restore und Zeitformatierung
src/game/candidates.ts  Gemeinsame Kandidatenfilter
src/game/logical-solver.ts Logische Zwangszüge und Erklärungen
src/game/catalog.ts     Gemeinsame Katalogverträge und stabile IDs
src/game/catalog-loader.ts Katalog-Laden und Promise-Caching
src/game/catalog-validation.ts Runtime-Prüfung der JSON-Daten
src/game/random-selection.ts Deterministisch testbare Rätselauswahl
src/game/daily.ts       Berliner Datum, Daily-Auswahl und Mitternachtsplanung
src/game/fnv1a.ts       Gemeinsame 32-Bit-FNV-1a-Hash-Funktion
src/persistence/       IndexedDB, Settings, Migrationen und Runtime-Validierung
src/ui/grid.ts          Format- und Zell-View-Models
src/ui/grid-dom.ts      DOM-Raster und ARIA-Attribute
src/ui/game-controller.ts Eingaben, Hinweise, Sitzungskontrolle, Snapshots und Abschluss
src/ui/hint-marker.ts   Hint-Marker, Symbolanzeige und ARIA-Labels
src/ui/daily-game.ts    Daily-Ladevorgang, Persistenz und Mitternachts-Reload
src/ui/free-game.ts     Katalogstart, Wiederaufnahme und asynchrone Zustände
src/ui/theme.ts         Theme-Zustandsmaschine
src/ui/theme-dom.ts     DOM-Theme-Controller mit lokaler Präferenz
tools/complete-solver.ts Build-seitiger vollständiger Solver
tools/generator.ts      Deterministischer Generator und Validierung
tools/difficulty.ts     Schwierigkeitsmetriken und Schwellen
tools/random.ts         Seed-Hash, Zufallsgenerator und Shuffle
tools/catalog-types.ts  Katalogtypen, IDs und Serialisierung
tools/generate-catalog.ts Deterministische Katalogproduktion
tools/validate-catalog.ts Katalog-Schema und Negativprüfungen
tools/run-catalog.mjs   Generate-/Freshness-CLI über Vite SSR
tools/e2e-server.mjs    Loopback-Staticserver für E2E- und Pages-Base-Smoke-Tests
src/css.d.ts            Type-Deklaration für CSS-Importe
src/style.css           Grundlegende Darstellung
tests/unit/             Vitest-Unit-Tests
tests/e2e/              Deterministische Playwright-E2E-Tests
.github/workflows/checks.yml CI-Checks und bedingtes Pages-Deployment
playwright.config.ts    Drei Browser-Projekte und Loopback-Webserver
vite.config.ts          Vite-, Pages-Base- und Loopback-Konfiguration
vitest.config.ts        Vitest-Konfiguration
docs/spec.md            Abgenommene fachliche Spezifikation
docs/accessibility.md   Automatisierte Nachweise und offene manuelle Audit-Checks
docs/plan.md            Abgenommener Implementierungsplan
docs/conventions.md     Code-, Git- und Dokumentationsregeln
docs/decisions.md       Technisches Decision Log
AGENTS.md               Verbindliche Regeln für Agenten
```

## Dokumentation

Fachliche und technische Entscheidungen sind nicht im Code versteckt, sondern in den verlinkten Dokumenten festgehalten. Die Dokumentationspflicht und die Regeln für weitere Tasks stehen in [AGENTS.md](AGENTS.md) und [docs/conventions.md](docs/conventions.md).

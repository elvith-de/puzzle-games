# AGENTS.md

## Projektüberblick

Puzzle Games ist eine statische Website für verschiedene Rätselspiele. Binairo ist das erste Spiel und wird ohne Backend auf GitHub Pages bereitgestellt. Der aktuelle Umsetzungsstand ist T-14 in Bearbeitung: automatisierte Tastatur-, ARIA-, Fokus- und Kontrastkorrekturen, responsive Mobile-Ansicht, In-place-Zellaktualisierung und Live-Eingabeansagen; manuell bestätigt sind Tastatur unter Linux, mobile Layouts in Simulation und mit Firefox/Chrome auf Android sowie Orca 51.2 mit Firefox 162.0.2 unter Fedora 45 für Zellen, Änderungen und Pfeilnavigation. Offen sind übrige Orca-Abläufe, der iPhone-Retest der sofortigen Eingabeansage sowie weitere Geräte und Browser; NVDA ist ans Ende verschoben, macOS/iPad sind nicht testbar.

Verbindlich sind die [Spezifikation](docs/spec.md), der [Implementierungsplan](docs/plan.md), die [Conventions](docs/conventions.md) und das [Decision Log](docs/decisions.md). Vor Änderungen sind diese Dokumente sowie die nächstgelegenen vorhandenen Code- und Testmuster zu lesen.

## Stack und Kommandos

- Node.js `>=22.12.0`, npm, TypeScript, Vite und Vitest.
- Kein UI-Framework und keine externen Laufzeitdienste.
- `npm run dev`: Dev-Server auf `127.0.0.1:5173`.
- `npm run build`: Produktions-Build.
- `npm run preview`: Build auf `127.0.0.1:4173` prüfen.
- `npm test`: Unit-Tests.
- `npm run typecheck`: Strikte TypeScript-Prüfung.
- `npm run generate:catalog`: Katalog unter `public/catalog/` deterministisch neu erzeugen.
- `npm run check:catalog`: Katalog byteweise auf veraltete Ausgaben prüfen.
- `npm run check`: Typecheck, Tests, Build und Katalog-Freshness.
- Ein Linter oder Formatter ist derzeit nicht eingerichtet.

## Regeln für Agenten

- Arbeite auf dem vom Nutzer bezeichneten Branch und in dessen vorhandenem PR. Pushe nicht auf `main`.
- Halte Änderungen klein und im Umfang des freigegebenen Tasks.
- Neue Abhängigkeiten benötigen eine Grundlage im freigegebenen Plan oder eine ausdrückliche Zustimmung des Nutzers.
- Deployments, produktive Konfiguration und veröffentlichende Änderungen erfordern vorherige ausdrückliche Zustimmung.
- Starte Dev- oder Preview-Server nur auf Loopback und beende sie nach dem Smoke-Test.
- Generierte Dateien niemals manuell bearbeiten. Build-Artefakte und `node_modules/` nicht committen.
- D-6 bleibt verbindlich: Aufeinanderfolgende Eingaben auf demselben Feld mit höchstens 500 ms Abstand zählen als ein Zug und gemeinsamer Undo-Schritt. Undo verändert weder verstrichene Zeit noch Hinweise-Zähler; Reset setzt Historie, Züge, Hinweise und Timer erst nach ausdrücklicher Inline-Bestätigung zurück.
- Gespeicherte Fortschritte werden vor dem Restore gegen Katalog-ID, Vorgaben, Historie, Zähler, Zeit und Abschlussstatus validiert. Korrupte oder unbekannte Versionen werden nicht stillschweigend übernommen. Schreibzugriffe erfolgen bei Änderungen sowie bei `visibilitychange`, `pagehide` und `destroy()`.
- Das Binairo-Raster verwendet eine Group mit nativen Buttons und Roving-Tabindex statt einer unvollständigen Grid/Gridcell-Struktur. Pfeiltasten navigieren; Enter und Leertaste bleiben native Aktivierung. Eigene Eingaben aktualisieren die vorhandenen Zell-Buttons statt das Grid zu ersetzen, damit Fokus und Screenreader-Cursor erhalten bleiben. Der neue Feldwert wird zusätzlich über die bestehende polite Statusregion mit `aria-atomic` gemeldet. Screenreader- und Browser-Erfolge werden nur nach echten Checks in `docs/accessibility.md` als bestanden markiert.
- Mobile Auswahlfelder bleiben über `.control-field` semantisch gruppiert; Format und Schwierigkeit dürfen sich eine Zeile teilen. Die ausführliche Spielhilfe bleibt ein natives `details`-Element. Der mobile Theme-Button zeigt A/☀/☾ in einer zentrierten Flex-Zeile und behält seinen vollständigen zugänglichen Namen. Mobile Raster verwenden `minmax(2.25rem, 1fr)` mit quadratischen Zellen: Kleine Raster füllen die Breite, große behalten ihr Scrollen. Layoutänderungen erzeugen kein automatisches Scrollen und keine Fokusverschiebung; ihre visuelle Wirkung gilt bis zum Geräteretest als unbestätigt.
- Hinweise füllen niemals automatisch Zellwerte aus. Jeder Abruf erhöht den Hinweise-Zähler; Undo erhält ihn, Reset setzt ihn zurück. Abschlussstatistik und Feieranimation bleiben bei `prefers-reduced-motion: reduce` ohne Bewegung nutzbar.
- Daily-Auswahl und Mitternachtswechsel werden ausschließlich aus dem absoluten Zeitpunkt in `Europe/Berlin` abgeleitet, niemals aus dem lokalen Kalenderdatum. Der aktuelle Abschlussstatus und der persistente `completedAt`-Marker werden getrennt gespeichert.
- Stage Dateien ausdrücklich per Pfad und prüfe vor jedem Commit `git status --short` sowie den staged Diff.

## Wichtige Pfade

- `src/main.ts`: DOM-Einstiegspunkt.
- `src/app.ts`: derzeitige testbare Anwendungsdaten.
- `src/game/`: Domänenmodell, Spielzustand und Historie, validierte Progress-Snapshots, aktiver Timer, Regel-Engine, logischer Solver und Hinweise, Katalog-Laden und -Validierung, Rätselauswahl und Daily-Auswahl.
- `src/persistence/`: IndexedDB-Adapter, Settings, Schema- und Datensatzmigrationen sowie Runtime-Validierung.
- `src/ui/`: reine View-Models sowie DOM-Adapter für Raster, Hint-Marker, Spiel- und Sitzungs-Controller, Freies Spiel, Tagesrätsel und Themes.
- `tools/`: vollständiger Solver, Generator, Schwierigkeitsmetriken und Katalogpipeline.
- `public/catalog/`: generiert und versioniert; ausschließlich über `npm run generate:catalog` ändern.
- `tests/unit/`: Vitest-Tests.
- `docs/spec.md`: fachliche Anforderungen mit FR-/NFR-IDs.
- `docs/accessibility.md`: automatisierte Nachweise und offene manuelle Screenreader-/Browser-Checks.
- `docs/plan.md`: Tasks T-1 bis T-17 und Entscheidungen D-1 bis D-8.

## Dokumentationspflicht

Dokumentation ist Bestandteil jedes Tasks und kein nachgelagerter Schritt. Ein Task ist erst abgeschlossen, wenn seine Änderungen in der Dokumentation reflektiert sind.

- Kurze Dokumentation gehört in die `README.md`.
- Umfangreichere Dokumentation gehört nach `docs/` und wird von der README verlinkt.
- Betroffene Regeln in diesem Dokument und in `docs/conventions.md` werden ebenfalls aktualisiert.
- Vor dem Abschluss wird geprüft, ob Code, Tests und Dokumentation übereinstimmen.

Der Nutzer möchte die Commit-History erst am Ende des gesamten Plans auf manuelle Änderungen prüfen. Bis dahin ist nicht nach jeder Task nachzufragen. Am Planende ist einmal zu prüfen, ob manuelle Änderungen existieren und in der Dokumentation reflektiert sind.

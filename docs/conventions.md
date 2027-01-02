# Conventions

## Code und Sprache

- TypeScript wird mit `strict`, `noUnusedLocals` und `noUnusedParameters` verwendet.
- ES Modules und die vorhandene Vite-Struktur sind verbindlich.
- Einrückung ist zwei Leerzeichen; Strings verwenden einfache Anführungszeichen und Anweisungen enden mit Semikolon.
- Oberflächentexte sind Deutsch. Technische Begriffe bleiben in ihrer etablierten Form, beispielsweise `Deployments`, `Backend` und `Screenreader`.
- Fachlogik wird von DOM-Zugriffen getrennt, damit sie mit Vitest in der Node-Umgebung testbar bleibt.
- Ein Linter oder Formatter ist derzeit nicht eingerichtet. Ein späteres Setup wird gesondert entschieden und dokumentiert.

## Git und Pull Requests

- Innerhalb eines aktiven Tasks bleibt der vom Nutzer bestätigte Branch und PR Zielort. Nach einem Merge wird für den nächsten Task ein neuer `vibe/`-Branch vom aktuellen `main` erstellt.
- Commits sind fokussiert und folgen der bisherigen Form, beispielsweise `docs:`, `feat:`, `test:` oder `chore:`.
- Ausschließlich taskbezogene Dateien werden ausdrücklich per Pfad gestaged. `node_modules/`, `dist/` und andere Build-Artefakte werden nicht committed.
- Vor jedem Commit werden Status und staged Diff geprüft.
- `public/catalog/` wird ausschließlich mit `npm run generate:catalog` verändert und niemals manuell bearbeitet. Vor dem Commit ist `npm run check:catalog` erfolgreich auszuführen.
- PR-Beschreibungen enthalten `Summary` und `Verification`. Ein vorhandenes Template hat Vorrang.
- `.github/workflows/checks.yml` muss bei Pull Requests und Pushes auf `main` erfolgreich laufen. Der `checks`-Job verwendet nur `contents: read` sowie `actions/checkout@v5` und `actions/setup-node@v5`; die Anwendung läuft mit Node.js 22. Der separate `pages`-Job ist auf Pushes auf `main` beschränkt, benötigt den erfolgreichen `checks`-Job und erhält nur `contents: read`, `pages: write` und `id-token: write`. Pull Requests erhalten keine Deployment-Rechte. Das Pages-Deployment ist für T-16 ausdrücklich freigegeben; weitere produktive Änderungen erfordern eine neue Zustimmung.
- Force-Pushes, das Löschen von Branches und Änderungen am Default-Branch sind nicht Teil der normalen Aufgabe.

## Tests und Reviews

- Reine TypeScript-Logik erhält Vitest-Unit-Tests unter `tests/unit/`.
- Vor dem Abschluss werden die für die Änderung relevanten Tests, `npm run typecheck` und bei Anwendungen oder Konfigurationen `npm run build` ausgeführt.
- Playwright-E2E-Tests liegen unter `tests/e2e/`. `npm run test:e2e` erzeugt den Produktions-Build und prüft 27 Abläufe in Chromium, Firefox und WebKit mit injizierten Zufallswerten und Uhren gegen einen Staticserver auf `127.0.0.1`. Die CI-Integration erfolgt über `.github/workflows/checks.yml` in T-16; Testartefakte und Browser-Caches werden nicht committed. Für einen Pages-Smoke dient `E2E_BASE_PATH=/puzzle-games` demselben Loopback-Server nach `npm run build:pages`; der Standard bleibt der Root-Pfad.
- Fehler werden anhand der konkreten Ausgabe behoben, nicht durch Raten an Symptomen.

## Dokumentationspflicht

Dokumentation ist Teil jedes Tasks. Ein Task ist erst fertig, wenn seine Änderungen in der README oder in einem verlinkten Dokument unter `docs/` beschrieben sind und betroffene Agent-Regeln aktualisiert wurden.

Die Commit-History wird gemäß Nutzerwunsch erst am Ende des gesamten Plans einmal auf manuelle Änderungen geprüft. Bis dahin unterbleibt die Nachfrage nach jedem Task. Fehlende Dokumentationsergänzungen werden weiterhin vor dem jeweiligen Task-Abschluss nachgezogen.

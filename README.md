# Puzzle Games

Puzzle Games soll verschiedene Rätselspiele als statische Website auf GitHub Pages bereitstellen. Die erste Version implementiert Binairo ohne Backend.

## Aktueller Stand

- Die [Spezifikation](docs/spec.md) und der [Implementierungsplan](docs/plan.md) sind abgenommen.
- T-1 ist umgesetzt: Die Projektgrundlagen mit Vite, TypeScript, Vitest und einer minimalen deutschen Anwendungs-Hülle stehen.
- T-2 ist umgesetzt: Domänenmodell, Spielzustand, alle 25 Feldformate sowie Adjazenz-, Anzahl- und Abschlussprüfung sind als reine TypeScript-Logik verfügbar.
- T-3 ist umgesetzt: Ein build-seitiger Solver prüft Eindeutigkeit mit Lösungslimit; ein wiederverwendbarer logischer Solver liefert erklärte Zwangszüge mit Basis- und fortgeschrittenen Techniken.
- T-4 ist umgesetzt: Ein deterministischer Generator erzeugt und validiert Rätsel; die Schwierigkeitsmetriken sind für 6×6, 6×8 und 14×14 in allen drei Stufen kalibriert.
- Die spielbare Oberfläche und die Katalogproduktion sind noch nicht implementiert. Als Nächstes ist T-5 mit Katalogproduktion und JSON-Pipeline vorgesehen.

## Technik

- Node.js `>=22.12.0` und npm
- TypeScript mit strikter Typprüfung
- Vite als Build-Werkzeug
- Vitest für Unit-Tests in der Node-Umgebung
- Kein UI-Framework, kein Backend, kein Tracking und keine externen Laufzeitdienste

Playwright ist für T-15 und GitHub Actions für T-16 vorgesehen; beide sind noch nicht eingerichtet.

## Installation und Start

```bash
npm install
npm run dev
```

Der Dev-Server ist ausschließlich an `127.0.0.1` auf Port `5173` gebunden: [lokaler Dev-Server](http://127.0.0.1:5173).

## Skripte

| Befehl | Zweck |
| --- | --- |
| `npm run dev` | Dev-Server auf `127.0.0.1:5173` starten |
| `npm run build` | Produktions-Build nach `dist/` erzeugen |
| `npm run preview` | Gebauten Stand auf `127.0.0.1:4173` prüfen |
| `npm test` | Unit-Tests einmalig ausführen |
| `npm run test:watch` | Unit-Tests im Watch-Modus ausführen |
| `npm run typecheck` | TypeScript ohne Ausgabedateien prüfen |
| `npm run check` | Typecheck, Tests und Produktions-Build ausführen |

## Projektstruktur

```text
index.html              Einstiegspunkt der Website
src/app.ts              Kleine, testbare Anwendungsdaten
src/main.ts             DOM-Einstiegspunkt
src/game/types.ts       Feld-, Rätsel- und Konflikttypen
src/game/rules.ts       Formate, Linienzugriff und Regel-Engine
src/game/state.ts       Erzeugung des Spielzustands
src/game/candidates.ts  Gemeinsame Kandidatenfilter
src/game/logical-solver.ts Logische Zwangszüge und Erklärungen
tools/complete-solver.ts Build-seitiger vollständiger Solver
tools/generator.ts      Deterministischer Generator und Validierung
tools/difficulty.ts     Schwierigkeitsmetriken und Schwellen
tools/random.ts         Seed-Hash, Zufallsgenerator und Shuffle
src/css.d.ts            Type-Deklaration für CSS-Importe
src/style.css           Grundlegende Darstellung
tests/unit/             Vitest-Unit-Tests
vite.config.ts          Vite- und Loopback-Konfiguration
vitest.config.ts        Vitest-Konfiguration
docs/spec.md            Abgenommene fachliche Spezifikation
docs/plan.md            Abgenommener Implementierungsplan
docs/conventions.md     Code-, Git- und Dokumentationsregeln
docs/decisions.md       Technisches Decision Log
AGENTS.md               Verbindliche Regeln für Agenten
```

## Dokumentation

Fachliche und technische Entscheidungen sind nicht im Code versteckt, sondern in den verlinkten Dokumenten festgehalten. Die Dokumentationspflicht und die Regeln für weitere Tasks stehen in [AGENTS.md](AGENTS.md) und [docs/conventions.md](docs/conventions.md).

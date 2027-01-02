# Implementierungsplan: Puzzle Games – Binairo (Version 1)

Status: Abgenommen

Grundlage: [Spezifikation](spec.md)

Die Aufwände in S/M/L sind grobe Orientierung, keine Zusagen. Jeder Task umfasst die unter Abschnitt 10 beschriebene Dokumentationspflicht.

## 1. Zusammenfassung und Architektur

Version 1 wird als statische TypeScript-Anwendung mit Vite und ohne UI-Framework umgesetzt. Ein build-seitiger Generator erzeugt 750 eindeutig und logisch lösbare Rätsel. Die Website lädt ausschließlich validierte statische JSON-Daten; Generator und vollständiger Solver werden nicht ins Browser-Bundle übernommen.

Die Anwendung wird in fünf Phasen gebaut. Solver und Generator kommen wegen ihres fachlichen und rechentechnischen Risikos vor der vollständigen Oberfläche. Jede Phase endet in einem prüfbaren Zwischenstand.

Vorgesehene Struktur:

```text
index.html
package.json
vite.config.ts
tsconfig.json
src/
  main.ts
  style.css
  game/
    types.ts
    rules.ts
    state.ts
    logical-solver.ts
    hints.ts
    catalog.ts
    daily.ts
  storage/
    indexeddb.ts
  ui/
    board.ts
    controls.ts
    theme.ts
    feedback.ts
tools/
  generate-catalog.ts
  complete-solver.ts
  validate-catalog.ts
public/
  catalog/
tests/
  unit/
  e2e/
docs/
  spec.md
  plan.md
  decisions.md
.github/
  workflows/
    checks.yml
```

Die finale Struktur darf während der Umsetzung vereinfacht werden, solange die fachliche Trennung und die Anforderungsabdeckung erhalten bleiben.

## 2. Verbindliche Konkretisierungen der ursprünglichen Spec-Punkte

Die folgenden Entscheidungen konkretisieren die ursprünglichen offenen Spec-Punkte und sind mit dieser Freigabe verbindlich.

### D-1: Anzahl-Konflikte (OQ-1)

Ein Anzahl-Konflikt wird angezeigt, sobald ein Ausgleich nicht mehr möglich ist. Bei einer Linienlänge `n` ist das der Fall, sobald eines der beiden Symbole mehr als `n/2` Vorkommen in dieser Zeile oder Spalte hat. Die Markierung erfolgt trotzdem erst nach der vereinbarten Verzögerung von zwei Sekunden ohne weitere Eingabe.

### D-2: Auswahl im Freien Spiel (OQ-2)

Das Freie Spiel wählt zufällig unter den zehn passenden Rätseln. Ein injizierbarer Zufallsgenerator ermöglicht deterministische Tests. Eine direkte Wiederholung des zuletzt gespielten Rätsels wird vermieden, sofern die Kombination weitere Rätsel enthält.

### D-3: Lösungstechniken und Schwierigkeit (OQ-3)

- **Basis:** Anzahl-Ergänzung in fast vollen Linien, erzwungene Gegensymbole bei zwei gleichen Nachbarn sowie bei dem Muster `X _ X`.
- **Fortgeschritten:** kombinierte Kandidatenelimination über Zeile und Spalte sowie mehrstufige Zwangsfolgerungen ohne Raten.
- **Leicht:** nur Basis-Techniken und vergleichsweise viele Vorgaben.
- **Mittel:** mindestens eine fortgeschrittene Technik, aber kurze Ableitungsketten.
- **Schwer:** fortgeschrittene Techniken und längere Ableitungsketten bei weniger Vorgaben.

T-4 kalibriert die genauen Schwellen anhand messbarer Merkmale wie benötigter Technik, Ableitungstiefe und Anzahl der Vorgaben. Der Technikkatalog und seine Schwellen werden in `docs/decisions.md` dokumentiert; die umgesetzte Kalibrierung ist unter [T4-2](decisions.md#t4-2-schwierigkeitskalibrierung) festgehalten.

### D-4: Tagesrätsel (OQ-4)

- Der Daily-Algorithmus erhält die feste Version `1` und das Epoch-Datum `2026-01-01`.
- Das Berliner Kalenderdatum wird mit `Intl.DateTimeFormat.formatToParts` und der Zeitzone `Europe/Berlin` bestimmt; DST wird dadurch über Kalenderdaten statt über feste Millisekunden-Offsets abgebildet.
- Der Tagesindex ist die Zahl der Kalendertage seit dem Epoch. Die 25 Formate und drei Schwierigkeiten werden in einer dokumentierten festen Reihenfolge gespeichert.
- `Formatindex = Tagesindex mod 25` und `Schwierigkeitsindex = Tagesindex mod 3`. Dadurch ändern sich Format und Schwierigkeit an aufeinanderfolgenden Tagen.
- Ein spezifizierter FNV-1a-Hash über Algorithmusversion, Berliner Datum, Format und Schwierigkeit bestimmt den Rätselindex von 0 bis 9.
- Rätsel-IDs sind stabil und enthalten Format, Schwierigkeit und Index. Die Auswahl erfolgt über diese IDs, nicht über veränderliche Arraypositionen.
- Änderungen am Algorithmus oder Katalog dürfen veröffentlichte Datumszuordnungen nicht stillschweigend verändern; dafür sind Versionierung und ein dokumentierter Migrationsfall vorgesehen.

### D-5: Hinweisdarstellung (OQ-5)

Ein Hinweis markiert Zielfeld und Symbol und zeigt eine kurze deutsche Erklärung in einer Screenreader-Live-Region. Er trägt das Symbol nicht automatisch ein. Jeder Abruf erhöht den Hinweise-Zähler.

### D-6: IndexedDB und Timer (OQ-6)

Die Datenbank `puzzle-games` startet mit Schema-Version 1 und zwei Object Stores:

- `settings` mit Schlüssel `key`: Farbschema und zuletzt gewähltes freies Rätsel.
- `progress` mit Schlüssel `key`: ein aktueller Eintrag für das Freie Spiel unter `free` sowie Tagesrätsel unter `daily:YYYY-MM-DD`.

Ein Fortschritt enthält Puzzle-ID, eigene Einträge, Historie, Zugzahl, Hinweise-Zähler, verstrichene Zeit, Abschlussstatus und Aktualisierungszeitpunkt. Die Historie bleibt über einen Reload erhalten. Aufeinanderfolgende eigene Feldänderungen am selben Feld mit jeweils höchstens 500 ms Abstand bilden eine Eingabegruppe und zählen gemeinsam als ein Zug; ein Feldwechsel oder ein größerer Abstand beginnt eine neue Gruppe. Der Timer zählt nur sichtbare aktive Spielzeit; beim Ausblenden oder Verlassen wird sie gespeichert, bei der Rückkehr fortgesetzt. Reset setzt Züge, Hinweise, Historie und Timer zurück. Undo nimmt die letzte Eingabegruppe zurück, stellt den Wert vor ihrer ersten Änderung wieder her und verringert die Zugzahl um eins, verändert aber nicht die bereits verstrichene Zeit oder den Hinweise-Zähler.

### D-7: Feieranimation (OQ-7)

Eine kurze, lokal mit CSS umgesetzte Animation von etwa 1,2 Sekunden wird ohne externe Assets angezeigt. Bei `prefers-reduced-motion: reduce` entfällt die Bewegung; Lösungsmeldung und Auswertung bleiben vollständig sichtbar.

### D-8: Lösungs- und Hinweisdaten (OQ-8)

Die öffentlichen JSON-Daten enthalten keine vollständige Lösung. Sie enthalten stabile ID, Format, Schwierigkeit und Anfangsbelegung. Der logische Solver wird für Hinweise zur Laufzeit wiederverwendet; Generator und vollständiger Solver bleiben build-seitig. Die Abschlussprüfung verwendet die Spielregeln, nicht eine mitgelieferte Lösung.

## 3. Phase 1: Projektgrundlagen, Regeln und Solver-Risiko

**Ziel:** Ein lauffähiges Projekt und ein früher Nachweis, dass die geforderte Rätselqualität technisch erreichbar ist.

**Zwischenstand:** Dev-Server und Build laufen; ein CLI-Prototyp erzeugt und validiert Beispielrätsel.

### T-1: Projekt- und Repo-Grundlagen — M

- **Beschreibung:** Vite, TypeScript, Vitest und erste Skripte einrichten. README, `AGENTS.md`, `docs/conventions.md` und `docs/decisions.md` anlegen, da diese Grundlagen derzeit fehlen.
- **Abnahme:** Dev-Server und Produktions-Build starten erfolgreich; erste Smoke-Tests laufen; README dokumentiert Installation, Skripte und Projektstruktur; Agent- und Commit-Regeln sind festgehalten.
- **Anforderungen:** NFR-6.
- **Abhängigkeiten:** keine.

### T-2: Domänenmodell und Regel-Engine — M

- **Beschreibung:** Feld-, Rätsel- und Spielzustands-Typen sowie alle 25 Formate, Adjazenzprüfung, Anzahlprüfung nach D-1 und Abschlussprüfung implementieren.
- **Abnahme:** Unit-Tests decken quadratische und rechteckige Felder, Linienränder, drei gleiche Nachbarn, erlaubte Paare, frühzeitige Anzahl-Konflikte und wiederholte Zeilen/Spalten ab.
- **Anforderungen:** FR-1, FR-2, FR-8, NFR-5.
- **Abhängigkeiten:** T-1.

### T-3: Vollständiger und logischer Solver — L

- **Beschreibung:** Build-seitigen Solver zur Eindeutigkeitsprüfung mit Abbruch nach der zweiten Lösung sowie wiederverwendbaren logischen Solver nach D-3 implementieren. Der logische Solver liefert den nächsten erzwungenen Zug für Hinweise.
- **Abnahme:** Tests unterscheiden eindeutige und mehrdeutige Rätsel; jede Technik hat eigene positive und negative Tests; der logische Solver findet keine Lösung durch Raten und liefert nachvollziehbare Schritte.
- **Anforderungen:** FR-4, FR-10, NFR-5; D-3 und D-8.
- **Abhängigkeiten:** T-2.

### T-4: Generator-Prototyp und Schwierigkeitskalibrierung — L

- **Beschreibung:** Deterministischen Generator für vollständige Lösungsraster und anschließendes Entfernen von Vorgaben bauen. Eindeutigkeit, logische Lösbarkeit und jeden richtigen Zwischenstand validieren. Schwierigkeit nach D-3 kalibrieren.
- **Abnahme:** Für repräsentative kleine, große und rechteckige Formate entstehen Rätsel aller drei Stufen; ungültige Kandidaten werden verworfen; derselbe Seed erzeugt dasselbe Ergebnis; die Validierung prüft auch richtige Zwischenstände auf einen erzwingbaren nächsten Zug.
- **Anforderungen:** FR-4, FR-5, NFR-5; D-3.
- **Abhängigkeiten:** T-3.

## 4. Phase 2: Katalog und Tagesrätsel-Logik

**Ziel:** Die spielbaren Inhalte und ihre reproduzierbare Auswahl stehen fest.

**Zwischenstand:** Ein vollständig validierter Katalog mit 750 Rätseln und eine getestete Daily-Auswahl sind vorhanden.

### T-5: Katalogproduktion und JSON-Pipeline — L

- **Beschreibung:** Alle 750 Rätsel deterministisch erzeugen, schematisch validieren und als versionierte statische JSON-Dateien bereitstellen. Große Kombinationen können in separate Dateien aufgeteilt werden, damit die Website nur benötigte Daten lädt.
- **Abnahme:** Genau zehn Rätsel je Format und Schwierigkeit; insgesamt 750; keine Lösungen in öffentlichen Daten; wiederholte Generierung ist byte-identisch; generierte Dateien werden zur Review und für stabile Daily-IDs eingecheckt, aber niemals manuell bearbeitet; ein CI-Check erkennt veraltete Ausgaben.
- **Anforderungen:** FR-4, FR-5, NFR-5; D-8.
- **Abhängigkeiten:** T-4.

### T-6: Deterministische Daily-Auswahl — M

- **Beschreibung:** Berliner Kalenderdatum, Tagesindex, Format-, Schwierigkeits- und Rätselauswahl nach D-4 implementieren.
- **Abnahme:** Tests mit festen Uhren zeigen identische IDs in verschiedenen lokalen Zeitzonen, korrekte Wechsel um Berliner Mitternacht einschließlich DST und veränderte Formate/Schwierigkeiten an aufeinanderfolgenden Tagen.
- **Anforderungen:** FR-7, NFR-5; D-4.
- **Abhängigkeiten:** T-5.

## 5. Phase 3: Vollständig spielbares Freies Spiel

**Ziel:** Binairo ist mit allen zentralen Spielmechaniken im Browser nutzbar.

**Zwischenstand:** Das Freie Spiel ist von der Rätselauswahl bis zum Lösungsabschluss spielbar; Tagesrätsel und dauerhafte Speicherung folgen in Phase 4.

### T-7: App-Shell, responsives Spielfeld und Themen — M

- **Beschreibung:** Minimalistische deutsche Oberfläche, responsives Raster, 🐛/🦋-Darstellung, unterscheidbare Vorgaben, System-Farbschema und manuellen Theme-Umschalter bauen.
- **Abnahme:** Alle 25 Formate bleiben auf Smartphone und Desktop bedienbar; eigene und vorgegebene Felder sind nicht nur farblich unterscheidbar; Theme folgt initial dem System und lässt sich umschalten.
- **Anforderungen:** FR-1, FR-3, FR-14, NFR-1, NFR-2, NFR-6.
- **Abhängigkeiten:** T-1, T-2.

### T-8: Spiel-Controller und verzögerte Konflikte — M

- **Beschreibung:** Klick-/Touch-Zyklus, gesperrte Vorgaben, Spielzustand, Konfliktmarkierung mit zwei Sekunden Debounce und Abschlusserkennung verbinden.
- **Abnahme:** Fake-Timer-Tests belegen den Zyklus `leer → 🐛 → 🦋 → leer`, unveränderliche Vorgaben und dass jede weitere Eingabe die zweisekündige Wartezeit neu startet; Konflikte und Abschluss werden korrekt dargestellt.
- **Anforderungen:** FR-2, FR-3, FR-8, FR-13; D-1.
- **Abhängigkeiten:** T-2, T-7.

### T-9: Katalog laden und Freies Spiel starten — M

- **Beschreibung:** Format- und Schwierigkeitsauswahl, Katalogdaten laden sowie zufällige Rätselauswahl nach D-2 implementieren. Lade-, Leer- und Fehlerzustände erhalten deutsche Rückmeldungen.
- **Abnahme:** Alle 75 Format-/Schwierigkeitskombinationen starten ein passendes Rätsel; die Auswahl bleibt testbar deterministisch; direkte Wiederholungen werden vermieden; fehlerhafte Katalogdaten führen zu einer verständlichen Fehlermeldung.
- **Anforderungen:** FR-5, FR-6; D-2.
- **Abhängigkeiten:** T-5, T-8.

### T-10: Undo, Reset, Timer und Zugzähler — M

- **Beschreibung:** Historie für eigene Züge, Reset auf Ausgangszustand mit Inline-Bestätigung, sichtbare aktive Spielzeit und Zugzählung nach D-6 implementieren.
- **Abnahme:** Tests belegen Undo auch nach mehreren Eingaben, Reset aller zugehörigen Zähler, unveränderte Vorgaben sowie korrektes Pausieren und Fortsetzen des Timers; Undo verändert weder Timer noch Hinweise-Zähler. Erster Reset-Klick, Abbrechen und Escape verändern den Spielstand nicht; erst die ausdrückliche Bestätigung setzt ihn zurück.
- **Anforderungen:** FR-9, FR-11; D-6.
- **Abhängigkeiten:** T-8.

### T-11: Hinweise und Lösungsabschluss — M

- **Beschreibung:** Logische Hinweise nach D-5, Hinweise-Zähler, Abschlussstatistik und reduzierte CSS-Animation nach D-7 bauen.
- **Abnahme:** Hinweise sind unbegrenzt, verändern das Feld nicht automatisch und werden gezählt sowie angekündigt; der Abschluss zeigt Zeit, Züge und Hinweise; bei reduzierter Bewegung bleibt die Auswertung ohne Animation nutzbar.
- **Anforderungen:** FR-10, FR-13, NFR-2; D-5 und D-7.
- **Abhängigkeiten:** T-3, T-10.

## 6. Phase 4: Tagesrätsel, Persistenz und Barrierearmut

**Ziel:** Beide Spielmodi sind vollständig, lokal speicherbar und barrierearm bedienbar.

**Zwischenstand:** Freies Spiel und Tagesrätsel überleben einen Reload und sind mit Tastatur und Screenreader nutzbar.

### T-12: Tagesrätsel-Oberfläche — M

- **Beschreibung:** Das täglich ausgewählte Rätsel mit Berliner Datum laden, ohne Format-/Schwierigkeitsauswahl starten und bei geöffneter Seite um Berliner Mitternacht wechseln; abgeschlossene Tagesrätsel sitzungsintern über Moduswechsel hinweg erkennbar halten.
- **Abnahme:** Browser mit unterschiedlichen lokalen Zeitzonen erhalten am selben absoluten Zeitpunkt dieselbe Puzzle-ID; nach Berliner Mitternacht erscheint das neue Rätsel.
- **Anforderungen:** FR-7; D-4.
- **Abhängigkeiten:** T-6, T-9.

### T-13: IndexedDB und Wiederaufnahme — L

- **Beschreibung:** Schema nach D-6, Theme-Speicherung, Fortschritte für Freies Spiel und Tagesrätsel inklusive Historie und Timer sowie eine versionierte Migrationsstrategie implementieren.
- **Abnahme:** Reload-Tests stellen Feld, Historie, Zähler, Timer, Theme und Tagesstatus wieder her; alte Schemaversionen werden migriert; beschädigte Daten werden nicht stillschweigend übernommen; es entstehen keine externen Netzwerkrequests.
- **Anforderungen:** FR-9, FR-11, FR-12, FR-14, NFR-3; D-6.
- **Abhängigkeiten:** T-10, T-11, T-12.

### T-14: Accessibility- und Browser-Audit — M

- **Beschreibung:** Vollständige Tastaturnavigation, sichtbare Fokus-Zustände, Screenreader-Texte und Live-Regionen, Kontraste, Touch-Größen und reduzierte Bewegung prüfen und nachbessern.
- **Abnahme:** Alle zentralen Abläufe sind ohne Maus möglich; NVDA- und VoiceOver-Checks sind dokumentiert; aktuelle Chrome-, Edge-, Firefox- und Safari-Versionen sowie mobile Viewports haben keine bekannten blockierenden Befunde.
- **Anforderungen:** FR-14, NFR-1, NFR-2, NFR-4.
- **Abhängigkeiten:** T-7, T-11, T-13.
- **Aktueller Stand:** PR #14 ist als `8b019a1` gemergt. Orca 51.2-1.fc45 mit Firefox 162.0.2 unter Fedora 45 (nativ) bestätigt Zellen, Feldänderungen, spaltenerhaltende Pfeilnavigation und die erweiterte Live-Region. VoiceOver auf iPhone 17 mit iOS 27.3.1 und Safari bestätigt Felder und sofortige Eingabeansagen. Der übrige Orca-Zentralablauf sowie weitere VoiceOver-, Browser- und Geräte-Checks bleiben offen; NVDA ist wegen der Windows-Reparatur ans Ende verschoben, macOS/iPad sind mangels Hardware nicht testbar.

## 7. Phase 5: End-to-End-Tests, Deployment und Abnahme

**Ziel:** Die geprüfte Anwendung wird reproduzierbar auf GitHub Pages veröffentlicht.

**Zwischenstand:** T-16 ist mit PR #19 (Merge `ab06ad3`) abgeschlossen. Der `main`-Lauf `53269450886` hat die Checks und die GitHub-Pages-Veröffentlichung erfolgreich ausgeführt. Die öffentliche HTTP-Prüfung bestätigt HTML, JavaScript und den Katalog mit 750 Rätseln in 75 Gruppen unter `/puzzle-games/`; der Nutzer hat die Seite zusätzlich im Browser bestätigt. T-17 Release-Review ist noch nicht gestartet.

### T-15: Playwright-End-to-End-Tests — M

- **Beschreibung:** Zentrale Abläufe für Freies Spiel, Tagesrätsel, Eingabe, Debounce, Undo/Reset, Hinweise, Persistenz und Abschluss automatisieren.
- **Abnahme:** Die Tests laufen lokal und in CI mit Chromium, Firefox und WebKit; mobile Viewports und Tastaturbedienung sind enthalten; Testdaten und Uhren sind deterministisch.
- **Anforderungen:** NFR-1, NFR-2, NFR-4, NFR-5.
- **Abhängigkeiten:** T-14.
- **Aktueller Stand:** Lokal umgesetzt und mit 27 erfolgreichen Tests in Chromium 161, Firefox 162.0.1 und WebKit 27.2 verifiziert. Neun Tests pro Browser decken Free Game, Daily und Mitternachtswechsel, Eingabe und Tastatur, 2000-ms-Debounce, Undo/Reset, Hinweise, IndexedDB-Persistenz, Abschluss, mobile Viewports und internes Scrollen ab. `npm run test:e2e` verwendet feste Zufallswerte und Uhren, echte Katalogdaten, den Produktions-Build und `tools/e2e-server.mjs` ausschließlich auf `127.0.0.1`. Die CI-Integration erfolgt über den Checks-Workflow in T-16; ein zusätzliches Browser-Cache-Volume ist vorerst nicht eingerichtet.

### T-16: GitHub Actions und GitHub Pages — M

- **Beschreibung:** Workflow für PR-Checks und Push auf `main` einrichten. Tests, Katalog-Aktualität und Build laufen vor dem Deployment; Vite erhält den passenden Base-Pfad für die Projektseite.
- **Abnahme:** PRs erhalten Checks; erst ein erfolgreicher Lauf auf `main` veröffentlicht; [elvith-de.github.io/puzzle-games](https://elvith-de.github.io/puzzle-games/) lädt Anwendung und Katalogdaten ohne externe Laufzeitdienste.
- **Anforderungen:** FR-5, FR-7, NFR-3, NFR-4, NFR-5.
- **Abhängigkeiten:** T-1, T-5, T-15.
- **Aktueller Stand:** Der Checks-Workflow `.github/workflows/checks.yml` läuft bei Pull Requests und Pushes auf `main` mit `contents: read`, Node.js 22 für die Anwendung, `actions/checkout@v5` und `actions/setup-node@v5`, `npm ci`, `npm run check`, Playwright-Installation und allen 27 E2E-Tests. Die bisherigen PR- und `main`-Läufe einschließlich `53209653367` sind erfolgreich. Nach ausdrücklicher Freigabe ist ein separater `pages`-Job ergänzt: nur bei Push auf `main`, nach `needs: checks`, mit jobbezogenen Pages-/ID-Token-Rechten, `npm run build:pages` und Vite-Base `/puzzle-games/`. Pages ist auf GitHub Actions eingestellt. Lokal sind 183 Unit-Tests, 27 E2E-Tests und der Chromium-Pages-Smoke erfolgreich. Der Remote-Lauf `53269450886` hat Checks und Deployment erfolgreich abgeschlossen; die öffentliche HTTP-Prüfung und der Browseraufruf des Nutzers bestätigen die Seite samt Katalog.

### T-17: Release-Review und Dokumentationsabgleich — M

- **Beschreibung:** Anforderungsmatrix, README, Entscheidungen und bekannte Einschränkungen final abgleichen; Produktions-Smoke-Test und Datenschutzprüfung durchführen.
- **Abnahme:** Jede FR und NFR ist durch Tests oder dokumentierte manuelle Checks abgenommen; der Katalog enthält 750 gültige Rätsel; alle OQs durch dokumentierte Entscheidungen ersetzt sind; die Produktionsseite erfüllt den freigegebenen Plan.
- **Anforderungen:** alle FR-1 bis FR-14 und NFR-1 bis NFR-6.
- **Abhängigkeiten:** T-16.
- **Aktueller Stand:** Noch nicht gestartet; T-16 ist mit erfolgreichem Deployment und Produktionsabruf abgeschlossen, der Release-Review kann als nächster separat freizugebender Task beginnen.

## 8. Anforderungsabdeckung

| Anforderung | Haupt-Tasks |
| --- | --- |
| FR-1 | T-2, T-7 |
| FR-2 | T-2, T-8 |
| FR-3 | T-7, T-8 |
| FR-4 | T-3, T-4, T-5 |
| FR-5 | T-4, T-5, T-9, T-16 |
| FR-6 | T-9 |
| FR-7 | T-6, T-12, T-13, T-16 |
| FR-8 | T-2, T-8 |
| FR-9 | T-10, T-13 |
| FR-10 | T-3, T-11, T-13 |
| FR-11 | T-10, T-13 |
| FR-12 | T-13 |
| FR-13 | T-8, T-11 |
| FR-14 | T-7, T-13, T-14 |
| NFR-1 | T-7, T-14, T-15 |
| NFR-2 | T-7, T-11, T-14, T-15 |
| NFR-3 | T-13, T-16, T-17 |
| NFR-4 | T-14, T-15, T-16 |
| NFR-5 | T-2 bis T-6, T-15, T-16 |
| NFR-6 | T-1, T-7, T-17 |

## 9. Risiken und Gegenmaßnahmen

- **Generator-Laufzeit und Vollständigkeit:** T-3 und T-4 kommen bewusst vor der Oberfläche. Früh gemessen wird, ob alle 75 Kombinationen in allen Schwierigkeitsstufen ausreichend Rätsel liefern. Falls nicht, werden Techniken und Kalibrierung nachgeschärft, ohne Eindeutigkeit oder Logikgarantie aufzuweichen.
- **Kataloggröße und Ladezeit:** T-5 misst Dateigrößen und teilt den Katalog bei Bedarf nach Kombinationen auf. Generierte Daten werden deterministisch und versionsstabil gehalten.
- **Daily-Konsistenz:** Stabile IDs, feste Sortierungen, Kalenderdatum statt DST-anfälliger Millisekunden und Zeitzonen-Tests reduzieren Abweichungen. Algorithmusänderungen benötigen einen dokumentierten Migrationsfall.
- **Emoji- und Farbwahrnehmung:** Textuelle Zustände, Formen beziehungsweise Beschriftungen und Screenreader-Ausgaben verhindern, dass Information nur über Emoji-Darstellung oder Farbe vermittelt wird.
- **Lokale Datenfehler:** Schema-Versionen, validierte Lesezugriffe und verständliche Fehlerzustände verhindern stillen Datenverlust.
- **CI und Pages-Veröffentlichung:** Checks und Deployment sind in T-16 eingerichtet; der Pages-Job ist auf erfolgreiche `main`-Checks beschränkt. Der Remote-Lauf `53269450886` und die öffentliche HTTP-Prüfung sind erfolgreich. Verbleibende Release- und Datenschutzprüfungen werden in T-17 behandelt.

## 10. Dokumentationspflicht und Definition of Done

Dokumentation ist Bestandteil jedes Tasks, nicht ein nachgelagerter Schritt. Ein Task ist erst fertig, wenn Code, Tests und die betroffenen Dokumente übereinstimmen. Kleine Änderungen gehören in die README, größere in `docs/`; betroffene Regeln in `AGENTS.md` und `docs/conventions.md` werden ebenfalls aktualisiert.

Am Ende des gesamten Plans wird die Commit-History einmal auf manuelle Änderungen geprüft und mit der Dokumentation abgeglichen; nicht nach jeder einzelnen Task.

Die Gesamtversion ist erst abgenommen, wenn:

- alle FR- und NFR-Punkte gemäß Abschnitt 8 abgedeckt sind,
- alle acht OQs durch freigegebene Entscheidungen oder dokumentierte Umsetzungsdetails ersetzt sind,
- Unit-, Integrations- und End-to-End-Tests erfolgreich sind,
- der Katalog vollständig validiert ist,
- Accessibility- und Browser-Checks dokumentiert sind,
- der Produktions-Smoke-Test auf GitHub Pages erfolgreich ist.

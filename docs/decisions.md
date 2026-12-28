# Decision Log

Die fachlichen Entscheidungen D-1 bis D-8 sind verbindlich im [Implementierungsplan](plan.md#2-verbindliche-konkretisierungen-der-ursprünglichen-spec-punkte) dokumentiert und werden hier nicht dupliziert. Dieses Log hält zusätzliche technische Entscheidungen fest.

## T1-1: npm und Node.js-Mindestversion

**Entscheidung:** npm ist Package Manager; `package-lock.json` wird committed. Die Mindestversion ist Node.js `>=22.12.0`.

**Begründung:** Die vorhandene Umgebung stellt Node.js `22.24.0` und npm `10.9.9` bereit. Die Lockdatei macht Installationen reproduzierbar.

## T1-2: Dev- und Preview-Server nur auf Loopback

**Entscheidung:** Vite bindet Dev auf `127.0.0.1:5173` und Preview auf `127.0.0.1:4173`, jeweils mit `strictPort`.

**Begründung:** Lokale Smoke-Tests benötigen keine öffentliche Erreichbarkeit. Feste Ports machen die Prüfung reproduzierbar.

## T1-3: Vitest zunächst in der Node-Umgebung

**Entscheidung:** Unit-Tests laufen mit Vitest in `environment: 'node'`; eine DOM-Testumgebung wird nicht vorzeitig hinzugefügt.

**Begründung:** Fachlogik soll unabhängig vom DOM getestet werden. Browser-Abläufe sind gemäß Plan in T-15 mit Playwright vorgesehen.

## T2-1: Zeilenweise Cell-Arrays und typisierte Konfliktberichte

**Entscheidung:** Spielfelder werden zeilenweise als Cell-Arrays mit `empty`, `caterpillar` und `butterfly` gespeichert. Adjazenzkonflikte liefern eindeutige Positionen; Anzahlkonflikte liefern Linienreferenzen mit Symbol, Anzahl und Limit. `createGameState` arbeitet auf einer Kopie der Ausgangszellen.

**Begründung:** Die Indizierung bleibt für quadratische und rechteckige Formate eindeutig. UI und Solver können dieselben reinen Funktionen verwenden, ohne Konfliktinformationen aus der Darstellung ableiten zu müssen.

## T3-1: Getrennter vollständiger und logischer Solver

**Entscheidung:** `tools/complete-solver.ts` verwendet deterministisches Backtracking mit MRV-Kandidaten und bricht beim vorgegebenen Lösungslimit ab. `src/game/logical-solver.ts` verwendet Anzahl-, Adjazenzpaar- und geteiltes-Paar-Techniken sowie die Kombination aller gültigen Zeilen- und Spaltenergänzungen. Logikschritte enthalten deutsche Erklärungen; ein leeres oder nicht eindeutig weiterführbares Feld führt nicht zu einer geratenen Eingabe.

**Begründung:** Der vollständige Solver bleibt build-seitig, während der logische Solver für Hinweise im Browser wiederverwendet werden kann. Die Trennung entspricht D-8 und hält öffentliche Rätsel-JSON ohne vollständige Lösungen.

## T4-1: Deterministische Generierung und logisch-first Filterung

**Entscheidung:** Ein FNV-1a-Hash und Mulberry32 steuern Lösungsraster und Digging-Reihenfolge deterministisch. Beim Entfernen filtert `measureDifficulty` zuerst nach logischer Lösbarkeit. Ein vollständig aus erzwungenen Schritten aufgebauter Lösungspfad impliziert Eindeutigkeit, weil jedes gesetzte Symbol in jeder gültigen Ergänzung notwendig ist. `findSolutions` prüft den finalen Kandidaten zusätzlich unabhängig.

**Begründung:** Die Reihenfolge vermeidet teueres Backtracking bei jedem Digging-Schritt, ohne die unabhängige Eindeutigkeitsprüfung am Ende zu ersetzen.

## T4-2: Schwierigkeitskalibrierung

**Entscheidung:** Bewertet werden Vorgabenquote, Schrittzahl, Rundentiefe und die Verwendung fortgeschrittener Technik. `solveInRounds` wendet Basis-Techniken zuerst an und verwendet Kreuzelimination nur, wenn keine Basis-Deduktion mehr verfügbar ist. Die maximale flache Tiefe ist `max(7, rows, columns)`.

- **Schwer:** gelöst, fortgeschrittene Technik, Tiefe mindestens 3 und Vorgabenquote höchstens 0,40; diese Klasse wird vor `mittel` abgegrenzt.
- **Mittel:** gelöst, fortgeschrittene Technik, Tiefe höchstens `max(7, rows, columns)` und Vorgabenquote zwischen 0,30 und 0,75.
- **Leicht:** gelöst, mindestens ein Schritt, keine fortgeschrittene Technik, Tiefe höchstens `max(7, rows, columns)` und Vorgabenquote zwischen 0,45 und 0,75.
- **Kein Level:** ungelöste oder nicht eindeutig klassifizierbare Kandidaten sowie vollständige Raster ohne Lösungsschritte.

**Begründung:** Die Schwellen wurden mit je drei gültigen Rätseln für 6×6, 6×8 und 14×14 kalibriert. Die Formatabhängigkeit berücksichtigt, dass größere Felder natürlich mehr logische Runden benötigen.

## T4-3: Validierung des logischen Lösungspfads

**Entscheidung:** `validateLogicalPath` folgt `getLogicalNextStep` vom Ausgangszustand bis zur vollständigen Lösung. An jedem Präfix muss ein weiterer erzwungener Schritt existieren und dessen Symbol muss mit der eindeutigen Lösung übereinstimmen. `validateGeneratedPuzzle` prüft zusätzlich Eindeutigkeit, logische Lösbarkeit und Schwierigkeit.

**Begründung:** So wird nicht nur das Endergebnis, sondern jeder Zustand des vom logischen Solver erzeugten richtigen Lösungspfads validiert.

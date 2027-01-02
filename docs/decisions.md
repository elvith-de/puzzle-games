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

## T5-1: Versioniertes Katalogformat mit stabilen IDs

**Entscheidung:** `public/catalog/index.json` enthält Version 1, die Gesamtanzahl und 75 Gruppenverweise. Jede Gruppe liegt in einer eigenen JSON-Datei mit zehn Rätseln. IDs folgen dem Muster `rRR-cCC-schwierigkeit-NN`; Formate, Schwierigkeitsgrade und Rätselindizes sind fest sortiert. Öffentliche Puzzle-Objekte enthalten ausschließlich `id`, `rows`, `columns`, `difficulty` und `initialCells`.

**Begründung:** Die Website kann nur die benötigte Gruppe laden. Stabile IDs unterstützen die Daily-Auswahl nach D-4, und das eingeschränkte Schema hält Lösungen und Generator-Metriken gemäß D-8 aus öffentlichen Daten heraus.

## T5-2: Deterministische Produktion und Freshness-Prüfung

**Entscheidung:** Katalog-Seeds folgen `catalog-v1:<gruppenname>:<index>`; fehlgeschlagene oder doppelte Kandidaten erhalten deterministische `:retry-N`-Suffixe. Jeder Kandidat durchläuft die Generator-Validierung auf Eindeutigkeit, Schwierigkeit und logischen Lösungspfad. `validateCatalogFiles` prüft zusätzlich Schema, Anzahlen, IDs, Zellwerte, Duplikate und die exakte Dateimenge. `tools/run-catalog.mjs` nutzt die vorhandene Vite-SSR-Laufzeit ohne neue Abhängigkeit oder Netzwerk-Listener.

`npm run generate:catalog` schreibt die Dateien und entfernt veraltete JSON-Dateien. `npm run check:catalog` erzeugt den erwarteten Katalog erneut im Speicher, validiert ihn und vergleicht alle Inhalte byteweise; fehlende, veränderte und zusätzliche Dateien führen zum Fehler. `npm run check` enthält diese Prüfung. Die Einbindung in einen GitHub-Actions-Workflow bleibt T-16 vorbehalten.

**Begründung:** Wiederholte Produktionen bleiben reproduzierbar, und lokale sowie spätere CI-Läufe erkennen veraltete generierte Ausgaben ohne manuelle Bearbeitung.

## T5-3: Begrenzte zeilenweise Lösungsraster-Konstruktion

**Entscheidung:** Vollständige Lösungsraster werden zeilenweise aus Mustern mit gleicher Symbolanzahl und höchstens zwei gleichen Nachbarn aufgebaut. Die Zufallsauswahl prüft dieselbe Adjazenzregel vertikal sowie Spaltenzahlen und verbleibende Ergänzungsmöglichkeiten. Nach höchstens 5.000 Platzierungen wird der Attempt verlassen und deterministisch mit dem nächsten Seed fortgesetzt.

**Begründung:** Die vorherige unbegrenzte zellweise Rückverfolgung konnte bei einzelnen gültigen Seeds sehr lange laufen. Die begrenzte Konstruktion hält die Produktion aller 750 Rätsel planbar; ein Regressionstest deckt die zuvor problematische 10×14-Gruppe ab.

## T6-1: Kanonische Daily-Abbildung

**Entscheidung:** `src/game/daily.ts` verwendet Algorithmusversion 1 und die Epoch `2026-01-01`. Die Formatreihenfolge entspricht `getGridFormats`: Zeilen durchlaufen `[6, 8, 10, 12, 14]` außen, Spalten dieselbe Reihe innen; die Schwierigkeiten folgen `leicht`, `mittel`, `schwer`. Der Tagesindex zählt Kalendertage seit der Epoch; vor der Epoch wird mathematisch positives Modulo verwendet. Formatindex ist `Tagesindex mod 25`, Schwierigkeitsindex `Tagesindex mod 3`.

Die FNV-1a-Eingabe ist exakt `v1|YYYY-MM-DD|<rows>x<columns>|<difficulty>`, beispielsweise `v1|2026-01-01|6x6|leicht`. `src/game/fnv1a.ts` hasht die UTF-8-Bytes mit 32 Bit; `Hash mod 10` bestimmt den Rätselindex. ID und `groupFile` folgen dem Katalogformat. Dieselbe Hash-Implementierung wird auch vom Generator verwendet.

**Begründung:** Die Abbildung ist vollständig dokumentiert und auch vor der Epoch definiert. Die gemeinsame Hash-Funktion verändert keine bisherigen Katalogzuordnungen.

## T6-2: Berliner Kalenderdaten und Versionierung

**Entscheidung:** Das Berliner Datum wird mit `Intl.DateTimeFormat.formatToParts`, `Europe/Berlin`, gregorianischem Kalender und lateinischen Ziffern bestimmt. Für den Tagesindex werden validierte Kalenderdaten als UTC-Mitternachte subtrahiert, niemals lokale Mitternachtsabstände mit festen Zeitzonen-Offsets. Ungültige Daten und Zeitpunkte werden mit `RangeError` abgelehnt. Die Auswahl liefert neben der ID auch `groupFile` für das spätere Laden.

Algorithmusversion ist Bestandteil von Hash und Auswahlresultat. Änderungen an der Abbildung erfordern eine neue Version und einen dokumentierten Migrationsfall, damit veröffentlichte Datumszuordnungen nicht stillschweigend wechseln.

**Begründung:** Gleiche Zeitpunkte liefern in allen lokalen Zeitzonen dieselbe ID. Berliner Mitternacht und DST-Wechseln mit 23 oder 25 Stunden werden über Kalenderdaten statt über feste Millisekunden-Offsets abgebildet.

## T7-1: Getrennte UI-View-Models und responsive Darstellung

**Entscheidung:** `src/ui/grid.ts` und `src/ui/theme.ts` enthalten reine View-Models und Zustandsübergänge; `grid-dom.ts` und `theme-dom.ts` kapseln DOM-Zugriffe, `main.ts` komponiert die Shell. Der Formatwähler zeigt alle 25 Formate. Die ursprünglich mit lokalen Demo-Rätseln umgesetzte Darstellungsvorschau wurde in T-9 durch den Katalogstart ersetzt.

Das Raster verwendet CSS-Grid mit formatabhängigen Zeilen und Spalten sowie `--cell-size: clamp(2.25rem, 4vw, 3rem)`. Große Formate erhalten einen eigenen horizontal scrollbaren, tastaturfokussierbaren Container statt eines Seitenüberlaufs. Vorgaben sind zusätzlich zu Farbe durch doppelte Umrandung, Fettdruck und einen Punkt erkennbar. Zellenlabels nennen Zeile, Spalte, Wert und Herkunft; Emojis sind für Screenreader ausgeblendet und Fokusrahmen sichtbar.

**Begründung:** Die Fachlogik bleibt ohne UI-Framework und neue Abhängigkeiten testbar. Alle Formate bleiben auf Smartphone und Desktop bedienbar, und Informationen werden nicht ausschließlich über Farbe oder Emoji vermittelt.

## T7-2: System- und manuelle Themes

**Entscheidung:** Der Theme-Zustand startet mit `preference: 'system'` und folgt `prefers-color-scheme`. Erst ein manueller Klick setzt `data-theme='light'` oder `data-theme='dark'`. Das CSS besitzt helle Basiswerte, eine System-Dark-Media-Query für `:root:not([data-theme='light'])` und einen manuellen Dark-Override. Systemänderungen werden nur im Systemmodus angewendet; eine manuelle Auswahl bleibt bestehen. Persistenz ist für T-13 vorgesehen.

Vitest verarbeitet CSS für Raw-Import-Tests. DOM-Tests verwenden kleine lokale Test-Doubles ohne neue Abhängigkeit; visuelle Playwright-Tests bleiben T-15 vorbehalten.

**Begründung:** Schon vor der Initialisierung folgt die Darstellung dem System. Der manuelle Override ist deterministisch, und die Tests bleiben ohne zusätzliche Pakete möglich.

## T8-1: Unveränderlicher Eingabezyklus und Controller-Lebenszyklus

**Entscheidung:** `playCell` arbeitet unveränderlich auf Kopien des Spielzustands und durchläuft `leer → caterpillar → butterfly → leer`. Vorgaben liefern denselben Zustandsverweis und lösen keine Änderung aus; eigene Eingaben werden auch bei Regelkonflikten übernommen. `renderGrid` gibt die erzeugten Button-Referenzen zurück und akzeptiert optional einen Klick-Handler pro Zellindex. `main.ts` beendete die Demo bei einem Formatwechsel; seit T-9 zerstört der Free-Game-Controller das bisherige Spiel bei einer Auswahländerung und vor jedem neuen Start.

**Begründung:** Zustandsübergänge sind ohne DOM testbar, Vorgaben bleiben nachweislich gesperrt und die Demo war bis zum Katalogstart in T-9 direkt spielbar.

## T8-2: Debounce, Konfliktmarkierung und Abschluss

**Entscheidung:** Jede eigene Eingabe löscht alte Konfliktmarkierungen, zeigt einen Pending-Status und startet einen Timer über 2.000 ms neu. Vorgaben starten keinen Konflikt-Timer. Adjazenzkonflikte markieren alle Positionen der betroffenen Gruppe; Anzahl-Konflikte markieren nur Zellen mit dem überzähligen Symbol in der betroffenen Zeile oder Spalte. Attribute und `aria-description` werden an vorhandenen Buttons aktualisiert, damit der Fokus erhalten bleibt. Eine Live-Statusregion kündigt Konflikte an.

Ein vollständiger regelkonformer Stand zeigt sofort die Abschlussmeldung, bricht ausstehende Timer ab und startet keinen neuen Konflikt-Timer. Konflikt- und Abschlussfarben werden durch Outline beziehungsweise Ausrufezeichen ergänzt. Timer, Zugzähler, Hinweise-Zähler, Statistiken und Feieranimation folgen in T-10 und T-11.

**Begründung:** Die Markierung erfolgt erst nach zwei Sekunden ohne weitere eigene Eingabe und nie auf Basis veralteter Markierungen. Abschluss und Konflikte bleiben auch für Screenreader verständlich.

## T9-1: Gemeinsamer Katalogvertrag und validierendes Laden

**Entscheidung:** `src/game/catalog.ts` enthält die von Generator, Daily-Auswahl und Website gemeinsam genutzten Katalogversion, Schwierigkeitsgrade, Typen und ID-Hilfsfunktionen. `createCatalogLoader` lädt relativ zu `./catalog` zuerst `index.json` und danach nur die benötigte Gruppendatei. Index- und Gruppen-Promises werden zwischengespeichert; fehlgeschlagene Promises werden verworfen, damit ein späterer Versuch erneut laden kann.

Die Runtime-Validierung akzeptiert nur die dokumentierten Felder und prüft Version, Anzahlen, Formate, Schwierigkeitsgrade, Dateinamen, stabile IDs, Zellwerte und Duplikate. Zusätzliche Felder wie `solution` oder `metrics` werden abgelehnt. `CatalogLoadError` und `CatalogEmptyError` liefern deutsche, dateibezogene Meldungen für Netzwerk-, HTTP-, JSON-, Schema- und Leerzustände.

**Begründung:** Ein gemeinsamer Vertrag verhindert auseinanderlaufende IDs zwischen Build und Browser. Das validierende, gruppenweise Laden hält die statische Website ohne Backend klein und verhindert, dass fehlerhafte oder lösungsverratende Katalogdaten stillschweigend verwendet werden.

## T9-2: Deterministisch testbare Auswahl ohne direkte Wiederholung

**Entscheidung:** `selectPuzzle` erhält den Zufallsgenerator als Parameter und akzeptiert nur endliche Werte von 0 inklusive bis 1 exklusive. Der Free-Game-Controller merkt sich die zuletzt gespielte ID je Format-/Schwierigkeitskombination; `selectPuzzle` filtert sie vor der Auswahl, wenn Alternativen vorhanden sind. Bei nur einem Rätsel ist die Wiederholung erlaubt.

Ein Integrationstest lädt über den neuen Loader alle 75 echten Gruppen und prüft 750 Rätsel sowie eine passende Auswahl je Kombination. Die JSON-Dateien werden dafür über Vite-Raw-Imports gelesen, ohne Node-Typdefinitionen oder eine neue Abhängigkeit hinzuzufügen.

**Begründung:** Injizierter Zufall macht die Auswahl reproduzierbar testbar. Die filterbasierte Auswahl verhindert direkte Wiederholungen, ohne die übrige Zufallsverteilung oder den Katalog zu verändern.

## T9-3: Free-Game-Controller und asynchrone Zustände

**Entscheidung:** `main.ts` komponiert Format-, Schwierigkeits- und Start-Auswahl mit `createCatalogLoader` und `createFreeGameController`. Der Start zerstört das vorherige Spiel, bevor die Lademeldung gesetzt wird, deaktiviert den Button und zeigt das Ergebnis in derselben Live-Statusregion wie der Spiel-Controller. Leere und fehlerhafte Katalogdaten erhalten eigene deutsche Statusarten.

Eine Auswahländerung beendet das angezeigte Spiel und invalidiert über eine Request-ID alle noch laufenden Ladungen. Späte Antworten oder Fehler veralteter Requests verändern DOM und Status nicht mehr. `destroy()` entfernt Listener, Spiel-DOM und Status und verhindert auch nachträglich abgeschlossene Ladungen. Die vorhandenen DOM-Test-Doubles decken diese Abläufe ab; visuelle Browser-Tests bleiben T-15 vorbehalten.

**Begründung:** Die Request-Invalidierung verhindert Rennen zwischen schnellen Auswahländerungen und langsamen Katalogantworten. Die feste Reihenfolge beim Start erhält die Lademeldung, und der vollständige Abbau vermeidet veraltete Timer, Eingaben und Statusanzeigen.

## T10-1: Unveränderliche Historie, Undo und Reset

**Entscheidung:** `GameState` enthält zusätzlich eine Historie von Eingabegruppen mit Zellindex, erstem vorherigem und letztem nächstem Wert sowie `moveCount` und `hintCount`. `playCell` beginnt standardmäßig einen neuen Eintrag und erhöht die Zugzahl um eins. Mit `groupWithPrevious` und demselben Zellindex wird stattdessen nur der Endwert des letzten Eintrags unveränderlich aktualisiert; Ausgangswert und Zugzahl bleiben erhalten. Vorgaben liefern weiterhin denselben Zustandsverweis. `undoLastMove` entfernt genau eine Eingabegruppe, stellt deren Ausgangswert wieder her und verringert die Zugzahl um eins. Wiederholtes Undo ist möglich; ohne Historie bleibt der Zustandsverweis unverändert.

`resetGameState` erzeugt aus demselben Puzzle einen frischen Zustand und setzt damit Feld, Historie, Züge und Hinweise zurück. Undo erhält den Hinweise-Zähler und verändert den bereits verstrichenen Zeitwert nicht. Historie und Zähler sind damit bereits in der Form für die geplante IndexedDB-Persistenz in T-13 verfügbar.

**Begründung:** Die unveränderlichen Übergänge halten vorige Zustände für Tests und eine spätere Wiederaufnahme intakt. Die Trennung von Historie und Timer verhindert, dass Undo die aktive Spielzeit versehentlich zurücksetzt.

## T10-2: Sichtbare aktive Spielzeit

**Entscheidung:** `createActiveTimer` verwaltet verstrichene Millisekunden und einen optionalen Startzeitpunkt mit injizierbarer Uhr. `start()` ist idempotent, `pause()` addiert das laufende Intervall, und `reset()` setzt auf null, ohne den bisherigen Laufend- oder Pausiert-Zustand zu wechseln. Der Controller startet die Zeit mit der sichtbaren Bereitstellung eines ungelösten Rätsels; Katalog-Ladezeiten zählen nicht. Abschluss, `destroy()`, `visibilitychange` auf `hidden` und `pagehide` pausieren. Sichtbarkeit beziehungsweise `pageshow` setzt ein ungelöstes Spiel fort.

Reset setzt die Zeit auf null und lässt sie bei sichtbarem aktivem Spiel ab null weiterlaufen. Undo verändert den bisherigen Zeitwert nicht; nur ein durch Undo neu entstehender oder entfallender Abschluss stoppt beziehungsweise startet das weitere Zählen. Die Anzeige wird nur mit vorhandenen Controls und nur während des Laufens einmal pro Sekunde aktualisiert. Sie verwendet `MM:SS`, ab einer Stunde `H:MM:SS`, und ist mit `aria-live='off'` nicht fortlaufend ansageaktiv. Sämtliche Intervalle und Visibility-/Page-Listener werden beim Destroy entfernt.

**Begründung:** Die Zeitmessung basiert auf Zeitstempeln statt auf der Zahl der Intervall-Callbacks und verliert daher keine Zeit durch verzögerte Callbacks. Die expliziten Visibility- und Page-Übergänge entsprechen D-6; das dauerhafte Speichern beim Verlassen bleibt T-13 vorbehalten.

## T10-3: Sitzungscontrols im Freien Spiel

**Entscheidung:** `main.ts` ergänzt eine responsive Gruppe mit Zeit, Zugzahl sowie den Buttons `Zug zurücknehmen` und `Zurücksetzen`. Der Free-Game-Controller reicht diese Controls an jeden neuen Game-Controller weiter. Undo startet wie eine Feldänderung die verzögerte Konfliktprüfung neu; ein bestätigter Reset bricht sie ab und zeigt den Ausgangszustand. Beim Destroy werden die Anzeigen auf null gesetzt und beide Buttons deaktiviert, damit Lade- und Auswahlzustände keine veralteten Sitzungsdaten zeigen.

**Begründung:** Die vorhandenen Controller-Grenzen bleiben erhalten, und alle neuen Abläufe sind mit DOM-Doubles sowie Fake-Timern prüfbar. Visuelle Browser-Tests bleiben T-15 vorbehalten.

## T10-4: Abschlussrahmen ohne Scroll-Clipping

**Entscheidung:** `.grid-scroll` erhält mit `padding: 0.5rem` rundum genug Platz für den Abschlussrahmen aus 3 px Outline-Stärke und 4 px Outline-Abstand. Der bisherige obere Abstand von 0.25 rem reichte nicht aus, sodass der Scrollcontainer die obere Rahmenlinie abschnitt. Ein Stylesheet-Regressionstest prüft Scroll-Padding und Abschlussrahmen gemeinsam.

**Begründung:** Der Rahmen benötigt insgesamt 7 px außerhalb des Rasters; der neue Abstand verhindert das Clipping auch bei großen, horizontal scrollbaren Feldern. Die visuelle Browser-Matrix bleibt T-15 vorbehalten.

## T10-5: Schnelle Mehrfachklicks als eine Eingabe

**Entscheidung:** Der Game-Controller merkt sich Zellindex und Zeitstempel der letzten tatsächlichen eigenen Eingabe mit derselben injizierbaren Uhr wie der Timer. Ein weiterer eigener Klick auf dasselbe Feld wird bei einem nicht negativen Abstand von höchstens 500 ms mit der bisherigen Gruppe zusammengefasst; genau 500 ms sind eingeschlossen. Ein Feldwechsel, ein größerer Abstand, Undo oder Reset beginnt eine neue Gruppe. Die Gruppe zählt als ein Zug, und Undo stellt direkt den Wert vor ihrer ersten Änderung wieder her.

Die Zeitmetadaten bleiben im Controller und nicht im persistierten `GameState`; die Historie enthält bereits die zusammengefassten Ausgangs- und Endwerte. Nach einem späteren Reload in T-13 beginnt die nächste Eingabe daher eine neue Gruppe, während vorhandene Gruppen und ihre Zugzahl erhalten bleiben. D-6 wurde für diese vom Nutzer gewählte Gesten-Semantik angepasst.

**Begründung:** Ein gezielt doppelter Klick auf `leer → Raupe → Schmetterling` wird als eine beabsichtigte Eingabe behandelt. Das zuvor unintuitive Undo über die zwischenzeitliche Raupe entfällt, während langsamere oder feldübergreifende Eingaben weiterhin einzeln zurückgenommen werden. Die reine Option `groupWithPrevious` hält die Fachlogik deterministisch testbar.

## T10-6: Inline-Bestätigung vor dem Reset

**Entscheidung:** Der erste Klick auf `Zurücksetzen` öffnet ausschließlich einen Inline-Bereich mit deutscher Warnung sowie den Buttons `Abbrechen` und `Wirklich zurücksetzen`. Erst letzterer führt den bisherigen Reset aus. `Abbrechen` und Escape schließen den Bereich ohne Änderung von Feld, Historie, Zählern oder Timer. Der Fokus liegt beim Öffnen auf `Abbrechen` und kehrt beim Schließen zum Reset-Button zurück.

Während der Bestätigung sind Spielfeld, Undo und der normale Reset-Button gesperrt; die aktive Spielzeit läuft nach den sichtbaren Aktivitätsregeln weiter. `aria-controls` und `aria-expanded` am Reset-Button sowie eine Alert-Textzeile machen den Zustand für Screenreader erkennbar. Eine eigene `[hidden]`-CSS-Regel verhindert, dass das Flex-Layout den ausgeblendeten Bereich weiterhin anzeigt. `destroy()` blendet die Bestätigung aus und entfernt alle zugehörigen Listener.

**Begründung:** Die Bestätigung verhindert den versehentlichen Verlust des gesamten Spielstands, ohne ein blockierendes natives `window.confirm` zu verwenden. Fokusführung, Escape und die unveränderte Zeit beim Abbruch sind mit den vorhandenen DOM-Doubles und Fake-Timern nachprüfbar.

## T11-1: Logische Hinweise ohne automatisches Ausfüllen

**Entscheidung:** `registerHint` erhöht unveränderlich ausschließlich `hintCount`; jeder Abruf zählt, auch wenn `getLogicalNextStep` keinen Zwangszug findet. Feld, Historie, Zugzahl und Timer bleiben unverändert. Der vorhandene logische Solver arbeitet auf dem aktuellen Spielstand und es werden keine Lösungsdaten aus dem Katalog geladen.

`src/ui/hint-marker.ts` ergänzt am Zielfeld ein `data-hint`, ein gestricheltes Outline und ein dekoratives Symbol-Badge mit `aria-hidden='true'`. Das ursprüngliche ARIA-Label bleibt erhalten und wird um Ziel, deutscher Symbolname und Solver-Erklärung ergänzt. Dieselben Informationen erscheinen mit Zeile, Spalte und Hinweisnummer in der vorhandenen Live-Statusregion. Ohne verfügbaren Zug erscheint eine deutsche Prüfen-Meldung; der Button bleibt im aktiven Spiel unbegrenzt nutzbar und ist nur bei Abschluss, Reset-Bestätigung oder Destroy deaktiviert.

Ein neuer Hinweis ersetzt den vorherigen Marker vollständig. Eigene Eingaben, Undo, Reset und Destroy entfernen ihn; Undo erhält die Hinweise-Zahl, Reset setzt sie auf null. Ein Hinweisabruf beendet außerdem die aktuelle 500-ms-Eingabegruppe, damit die nächste Feldänderung einen neuen Zug beginnt.

**Begründung:** Die Trennung zwischen Zustandszählung und DOM-Marker verhindert automatisches Ausfüllen und das Verraten weitere Lösungsschritte. Symbol, Text und ARIA-Label tragen die Information unabhängig von Farbe oder Emoji-Darstellung.

## T11-2: Abschlussstatistik und reduzierte Feieranimation

**Entscheidung:** Die Abschlussmeldung enthält final formatiert `Gelöst! Zeit: <Zeit>, Züge: <Zugzahl>, Hinweise: <Anzahl>.` Dieselben Werte bleiben in den Sitzungsanzeigen sichtbar. Ein lokales Span mit `aria-hidden='true'` zeigt 🎉 und wird über CSS-Keyframes für 1,2 Sekunden in Opazität und Transformation animiert; externe Assets werden nicht verwendet.

Der Übergang zu einem ungelösten Spiel sowie Reset und Destroy blenden das Span aus; ein erneuter Abschluss zeigt es erneut. Bei `prefers-reduced-motion: reduce` wird `animation: none` gesetzt; das statische Symbol und die vollständige textliche Auswertung bleiben ohne Bewegung nutzbar. DOM-Tests prüfen Statistik und Sichtbarkeit, Stylesheet-Tests Dauer und Reduced-Motion-Regel. Die visuelle Browser-Matrix bleibt T-15 vorbehalten.

**Begründung:** Die Auswertung ist unabhängig von der Animation vollständig und screenreadertauglich. Die reduzierte Bewegungsvariante entfernt nur die Bewegung, nicht die Information oder die Rückmeldung des Abschlusses.

## T12-1: Eigenständiger Daily-Modus und exakte Katalog-ID

**Entscheidung:** `main.ts` bietet einen Moduswähler für `Freies Spiel` und `Tagesrätsel`. Im Daily-Modus werden Format-, Schwierigkeits- und Start-Auswahl ausgeblendet; ein Daily-Panel zeigt Berliner Datum, Format und Schwierigkeit. Beide Modi verwenden denselben Katalog-Loader und dieselben Sitzungscontrols. Beim Moduswechsel wird der aktive Controller zerstört, sodass Listener, Timer und späte Responses nicht in den anderen Modus wirken.

`createDailyGameController` bestimmt die Selection aus dem injizierten absoluten Zeitpunkt, lädt deren Gruppe und sucht explizit nach `selection.puzzleId`. Eine fehlende ID erzeugt eine deutsche `CatalogEmptyError`-Meldung. Request-IDs verwerfen Antworten nach Destroy oder einem neueren Start. Der Spiel-Controller erhält über `onComplete` einen Callback für den Daily-Abschluss.

**Begründung:** Die Oberfläche startet das Tagesrätsel ohne zusätzliche Auswahl und verhindert, dass eine andere Gruppe oder eine zufällige Puzzle-ID angezeigt wird. Die vorhandene Free-Game-Logik bleibt unverändert wiederverwendbar.

## T12-2: DST-sicherer Mitternachtswechsel

**Entscheidung:** `getNextBerlinMidnight` bestimmt das nächste Berliner Kalenderdatum und bildet dessen Mitternacht über iterativ bestimmte `Intl`-Offsetdaten auf einen UTC-Zeitpunkt ab. Das Ergebnis wird gegen das Berliner Kalenderdatum validiert. `getMillisecondsUntilNextBerlinDay` liefert den positiven Abstand für den Scheduler.

Der Daily-Controller plant den nächsten Wechsel bereits vor dem Katalog-Laden. Dadurch invalidiert ein Mitternachts-Reload eine noch laufende alte Ladung über die Request-ID, statt einen veralteten Vortag anzuzeigen. Nach jedem Reload wird die nächste Mitternacht neu berechnet; 23- und 25-Stunden-Tage werden dadurch nicht mit festen 24-Stunden-Intervallen angenähert.

**Begründung:** Lokale Zeitzonen des Browsers beeinflussen weder ID noch Wechselzeitpunkt. Die Kalender- und Offsetberechnung berücksichtigt DST, und die frühe Timer-Registrierung schließt die Lücke zwischen Mitternacht und langsamen Netzwerkantworten.

## T12-3: Abschlussmerker nur für die aktuelle Sitzung

**Entscheidung:** `main.ts` besitzt ein geteiltes `Set<string>` für abgeschlossene Berliner Kalenderdaten. Der Abschluss-Callback trägt das Datum ein; das Daily-Panel zeigt `Heute bereits gelöst ✓` beziehungsweise `Noch nicht gelöst` und setzt zusätzlich `data-completed`. Beim Moduswechsel bleibt die Menge erhalten, ein neuer Daily-Controller liest sie beim Start aus. Ein neuer Tag beginnt ohne Markierung.

Der Moduswechsel startet das Rätsel erneut und übernimmt keinen Spielfortschritt. Ein bereits gelöstes Tagesrätsel darf zur Übung erneut gespielt werden, während das Abschlussmerkmal sichtbar bleibt. IndexedDB, Historie, Timer und dauerhafter Abschlussstatus folgen in T-13.

**Begründung:** Die Anforderung nach einem sichtbaren Abschluss ist bereits vor der Persistenz erfüllbar, ohne einen unvollständigen Speicherstand vorzutäuschen. Tests decken Controller-Wechsel, Tageswechsel, alle 365 realen Daily-IDs aus 2026, Zeitzonen, DST und Mitternachts-Reloads ab.

## T13-1: IndexedDB-Schema und versionierte Migration

**Entscheidung:** `IndexedDbProgressStore` öffnet ausschließlich lokal die Datenbank `puzzle-games` in Version 1. Die Object Stores `settings` und `progress` verwenden `keyPath: 'key'`. Settings enthalten versionierte Einträge für `theme` und `free`; Progress verwendet `free` sowie `daily:YYYY-MM-DD`.

Ein Datenbank-Upgrade von Version 0 ergänzt fehlende Stores, ohne vorhandene Daten zu löschen. Progressdatensätze tragen zusätzlich eine Datensatzversion: Die explizit definierte Legacy-Version 0 mit `moves`, `hints` und `elapsed` wird beim Lesen nach Version 1 mit `moveCount`, `hintCount` und `elapsedMilliseconds` migriert und zurückgeschrieben. Unbekannte Versionen, eine neuere Datenbankversion und fehlendes IndexedDB erzeugen deutsche `PersistenceError`; es gibt keinen stillen Memory-Fallback in der Anwendung.

**Begründung:** D-6 bleibt die verbindliche Schema-Grundlage. Die zusätzliche Datensatzversion macht Migrationen testbar, ohne die Datenbankversion vorschnell zu erhöhen oder beschädigte beziehungsweise zukünftige Daten zu überschreiben.

## T13-2: Validierte Snapshots und aktive Timer-Zeit

**Entscheidung:** Ein Progress-Snapshot enthält Puzzle-ID, Zellwerte, Historie, Zug- und Hinweise-Zähler, verstrichene Millisekunden, aktuellen Abschlussstatus, Aktualisierungszeitpunkt und optional die letzte Eingabe sowie `completedAt`. Vor dem Restore wird die Historie gegen die Katalog-Vorgaben nachgespielt. Dabei sind gruppierte Mehrfachzyklen desselben Feldes ausdrücklich zulässig. Zugzahl und Historienlänge, Zellkette, unveränderte Vorgaben, kanonische Zeitstempel und `completed === isSolved(cells)` werden geprüft.

`createActiveTimer` akzeptiert eine validierte Anfangszeit. Der Controller speichert nach Eingaben, Hinweisen, Undo und Reset sowie bei `visibilitychange`, `pagehide`, `pageshow` und `destroy()`. Dabei pausiert die Zeit nach den vorhandenen Sichtbarkeitsregeln und wird mit ihrem bis dahin aktiven Stand serialisiert. IndexedDB-Schreibzugriffe gelten erst nach `transaction.oncomplete` als erfolgreich.

**Begründung:** Ein formal gültiges JSON-Objekt ist noch kein konsistenter Spielstand. Die fachliche Nachprüfung verhindert stillschweigend übernommene Korruption, während die Snapshot-Grenze Feld, Historie, Eingabegruppen und Timer über Controller- und Seiten-Reloads erhält.

## T13-3: Wiederaufnahme in Free Game, Daily und Theme

**Entscheidung:** `main.ts` teilt eine `IndexedDbProgressStore`-Instanz zwischen beiden Modi und dem Theme. `freeGame.start(true)` liest Format, Schwierigkeit und stabile Puzzle-ID aus `settings/free`, lädt genau dieses Rätsel und restauriert `progress/free`; ohne gespeicherte Auswahl erfolgt die bisherige Zufallsauswahl. Der ausdrückliche Start-Button ruft weiterhin `start(false)` auf und vermeidet auch nach einem Reload die Direktwiederholung.

Daily lädt nach der Katalogprüfung `progress/daily:YYYY-MM-DD`; ein Mitternachtswechsel verwendet automatisch den neuen Schlüssel. Der optionale `completedAt`-Zeitstempel wird beim ersten Abschluss gesetzt und bei jedem späteren Snapshot behouden. Er ist vom aktuellen `completed`-Status getrennt, sodass „Heute bereits gelöst“ auch nach Undo oder Reset und einem Reload sichtbar bleibt. Bei einem älteren abgeschlossenen Snapshot ohne `completedAt` dient dessen `updatedAt` als Migrationswert.

Die Theme-Präferenz wird asynchron geladen, während zunächst das System-Theme sichtbar bleibt. Eine manuelle Interaktion vor Abschluss des Ladens hat Vorrang vor der späten Antwort; jede manuelle Änderung wird lokal gespeichert.

**Begründung:** Die Wiederaufnahme verändert nicht die deterministische Rätselauswahl oder die Berliner Datumslogik. Sie setzt auf vorhandenen Request-IDs und Controller-Grenzen auf und hält den Daily-Abschluss auch bei späterem Weiterspielen persistent.

## T13-4: Persistenztests ohne neue Abhängigkeiten

**Entscheidung:** Tests verwenden einen validierenden In-Memory-Store und einen kleinen asynchronen IndexedDB-Double für Open/Upgrade, Requests, Object Stores und Transaction-Completion. Der produktive Adapter läuft dabei unverändert. Tests decken Schema und Schlüssel, Verbindungswechsel, Legacy-Migration mit Rückschreiben, korrupte und unbekannte Datensätze, fehlende IndexedDB, Free-/Daily-Reloads, Theme-Reload, Timer und Eingabegruppen ab. Ein Fetch-Double weist nach, dass die Persistenz keine Netzwerkrequests auslöst.

**Begründung:** Es waren keine neuen Pakete nötig. Die automatisierten Tests belegen Adapter- und Controller-Verhalten in Node, ersetzen aber nicht die echte IndexedDB-/Reload-Matrix in aktuellen Browsern; diese bleibt ausdrücklich T-15 vorbehalten.

## T14-1: Native Button-Gruppe mit Roving-Tastaturnavigation

**Entscheidung:** Das Audit hat die bisherige Struktur aus `role='grid'` und direkt enthaltenen Buttons mit `role='gridcell'` verworfen: Es fehlten Row-Eltern, und die Gridcell-Rolle überschrieb die native Button-Semantik. Das Raster verwendet jetzt eine beschriftete Group mit nativen Buttons. Zeile, Spalte, Wert, Herkunft und die Aktivierung mit Enter oder Leertaste stehen im deutschen Zell-Label; Vorgaben bleiben über `aria-disabled`, Doppelrahmen, Fettdruck und Punkt erkennbar.

Ein Roving-Tabindex begrenzt die Tab-Stationen auf den Scrollcontainer und eine Zelle. Pfeiltasten bewegen innerhalb der Zeilen und Spalten, Home/End innerhalb der Zeile und Strg+Home/End an die Rasterenden. Der Navigations-Handler fängt Enter, Leertaste und andere Tasten nicht ab. Der vorhandene Fokus-Restore nach einem Re-Render aktualisiert über das Fokus-Ereignis auch den Roving-Tabindex.

**Begründung:** Native Button-Semantik und eine vollständige, verständliche Tastaturbedienbarkeit sind wichtiger als ein formaler Grid-Name mit unvollständiger ARIA-Struktur. Die Positionsinformationen bleiben ohne ungültige `aria-rowindex`-/`aria-colindex`-Attribute auf Buttons erhalten.

## T14-2: Fokus, Theme-Name, Kontraste und Touch-Grenzen

**Entscheidung:** Eine eigene `.grid-cell:focus-visible`-Regel mit drei Pixel Outline und negativem Offset steht nach den Konflikt- und Hint-Regeln. Bei gleicher Spezifität überschreibt sie deren Outline und hält den Tastaturfokus sichtbar. Der zugängliche Name des Theme-Buttons enthält jetzt denselben System-, Hell- oder Dunkel-Zustand wie sein sichtbarer Text sowie die Umschaltaktion.

Die Kontrasttests lesen die tatsächlichen CSS-Variablen und berechnen Text- und Nicht-Text-Verhältnisse. Die kleinsten geprüften Werte betragen im hellen Theme 7,05:1 für Text und 4,51:1 für Nicht-Text, im dunklen Theme 8,12:1 und 5,62:1. Die Farben bleiben daher unverändert. Buttons und Selects behalten 44 px Mindesthöhe; der seit T-7 festgelegte Zell-Clamp bleibt bei 36–48 px. Das erfüllt die WCAG-2.2-Mindestgröße von 24 px, nicht durchgehend die optionale 44-px-Empfehlung; die reale Touch-Nutzung bleibt ein offener Gerätetest.

**Begründung:** Die nachweisbaren Blocker betreffen Tastatur, Semantik und Fokus, nicht die vorhandenen Farbwerte. Eine ungeprüfte visuelle Änderung wäre ohne Browser-Audit nicht begründet.

## T14-3: Automatisierte Nachweise und offene manuelle Abnahme

**Entscheidung:** `docs/accessibility.md` trennt automatisierte Nachweise von manuellen Teilergebnissen und offenen Checks. Dokumentiert sind Tastatur- und ARIA-Tests, Fokus-Restore, Live-Regionen, Reset/Escape, Reduzierte Bewegung, CSS-Kontraste und Touch-Grenzen. Die manuelle Rückmeldung bestätigt die Tastaturbedienung mit Chrome/Firefox unter Linux und horizontales Scrollen mit Firefox unter Android. NVDA unter Windows, VoiceOver auf macOS und iPhone sowie die übrige Browser-Matrix bleiben OFFEN; macOS und iPad konnten mangels Geräten nicht getestet werden.

**Begründung:** In der Sandbox sind weder Browser noch NVDA oder VoiceOver verfügbar. Die bestätigten Teilergebnisse ersetzen keine vollständige Matrix. T-14 wird als Draft geführt und nicht als vollständig abgenommen bezeichnet; die Restabnahme überschneidet sich mit den für T-15 geplanten End-to-End-Tests.

## T14-4: Kompakte mobile Anordnung nach Screenshot-Befund

**Entscheidung:** Die Labels und Selects für Spielmodus, Feldformat und Schwierigkeit werden in `.control-field`-Gruppen zusammengefasst. Unter 40 rem stehen Feldformat und Schwierigkeit in zwei gleich breiten Spalten, der Spielmodus bleibt eine kompakte Zeile und „Rätsel starten“ nutzt eine eigene volle Zeile. Header und vertikale Abstände werden mobil reduziert. Die ausführliche Spielhilfe wird ein standardmäßig geschlossenes, natives `details`-Element mit einer mindestens 44 px hohen Summary; die bestehende `aria-describedby`-Verknüpfung zum Spielfeld bleibt erhalten.

Es gibt kein automatisches Scrollen und keine Fokusverschiebung. Zellgrößen, Themes, horizontale Scrollcontainer und Spiellogik bleiben unverändert. Der gemeldete initiale Viewport-Befund ist damit im Code adressiert, aber bis zum erneuten Test auf dem Android-Gerät und bei 320 px nicht als visuell verifiziert markiert.

**Begründung:** Die Gruppierung und die einklappbare Hilfe reduzieren die Höhe, ohne wichtige Bedienelemente zu entfernen oder die native Tastaturbedienung zu verändern. Eine reine CSS-/DOM-Prüfung kann die tatsächliche Verbesserung im initialen Viewport nicht belegen.

## T14-5: Mobiler Icon-Theme-Button und flexible Rasterbreite

**Entscheidung:** Unter 40 rem steht der Header in einer nicht umbrechenden Zeile. Der Theme-Button wird eine 44 × 44 px große Schaltfläche oben rechts; CSS-Pseudoelemente zeigen `A` für System, `☀` für Hell und `☾` für Dunkel anhand des vorhandenen `data-theme-preference`. Der sichtbare Langtext wird mobil nur visuell zurückgenommen. `textContent`, der vollständige zustandsabhängige `aria-label`, die Theme-Logik und die Persistenz bleiben unverändert.

Mobile Raster erhalten `width: 100%`, `min-width: min-content`, Spalten mit `minmax(2.25rem, 1fr)` und Zellen mit `aspect-ratio: 1`; die festen Desktop-Zeilenspuren werden mobil durch automatische Zeilen ersetzt. Dadurch verteilen fraktionale Spuren freie Breite auf kleine Raster, während die Min-content-Breite großer Raster weiterhin den vorhandenen Scrollcontainer auslöst. Der Desktop-Clamp `clamp(2.25rem, 4vw, 3rem)` und die Spiellogik bleiben unverändert. Die Scrollregion heißt jetzt neutral „bei Bedarf horizontal scrollbar“.

**Begründung:** Die erste Kompaktansicht wurde auf Android positiv beurteilt, jedoch nicht explizit bei 320 px. Icons und flexible Raster setzen die beiden neuen Gerätewünsche ohne Paket oder JavaScript-Layoutmessung um. Ihre tatsächliche Breite, Quadratik und Scrollgrenze müssen auf Android und bei 320 px erneut geprüft werden; die automatisierten Tests belegen nur die vorhandenen CSS-Regeln.

## T14-6: Zentrierung des mobilen Theme-Icons

**Entscheidung:** Die Firefox-Simulationen bei 320 px und simulierten 412 px haben Layout und breites 6×6-Raster positiv bestätigt, aber ein zu hoch sitzendes Theme-Icon gezeigt. Der mobile Button verwendet jetzt `display: flex` mit horizontaler und vertikaler Zentrierung statt `display: grid`. Der Button erhält `line-height: 0`, das Pseudoelement `display: block` und `line-height: 1`. Ein manueller Transform- oder Abstands-Offset wird nicht verwendet; der vollständige zugängliche Name bleibt unverändert.

**Begründung:** Der per `font-size: 0` nur visuell zurückgenommene Langtext bleibt ein anonymes Element und kann zusammen mit dem Pseudoelement unerwünschte Grid-Platzierung erzeugen. Eine einzige zentrierte Flex-Zeile beseitigt diese Layout-Ursache, statt die Symbole mit geratenen Pixelwerten zu verschieben. Die Korrektur ist automatisiert getestet und in der Firefox-Simulation sowie mit Firefox und Chrome auf einem echten Android-Gerät als optisch richtig bestätigt.

## T14-7: Externe Screenreader-Planung und Icon-Bestätigung

**Entscheidung:** Commit `465ad50` wird per Fast-forward ohne Konfliktauflösung übernommen. Er ergänzt `.gitignore` um `node_modules/` und `dist/` sowie die Screenreader-Planung für Orca unter Fedora/KDE, NVDA unter Windows 11 und VoiceOver auf einem iPhone. Letzteres ist ein Firmengerät, dessen Geräteverwaltung Bedienungshilfen möglicherweise einschränkt. Die anschließende Rückmeldung des Testers zur optisch richtigen Icon-Zentrierung wurde zunächst nur für die Firefox-Simulation vermerkt; T14-8 ergänzt die echte Android-Bestätigung. Alle übrigen Screenreader-/Browser-Checks bleiben offen.

**Begründung:** Die andere Debug-Session bleibt mit ihrem Commit und ihren Notizen vollständig erhalten. Die neuen Ignore-Regeln betreffen nur Abhängigkeiten und Build-Artefakte; es werden keine Abhängigkeiten oder produktiven Codepfade geändert. Die übrigen Tests werden wie angekündigt später nachgeholt.

## T14-8: Echte Android-Bestätigung für Icon und Rastergröße

**Entscheidung:** Die Testerückmeldung wird um Firefox und Chrome auf einem echten Android-Gerät erweitert: Das korrigierte Theme-Icon sitzt optisch richtig, ein 6×6-Raster wird größer dargestellt und ein 14×14-Raster scrollt weiterhin horizontal. Die Bestätigung gilt für Firefox und Chrome und wird entsprechend in der Matrix geführt. Auf dem Gerät wurde 320 px nicht explizit eingestellt. Die Matrix übernimmt diese Ergebnisse ohne Änderung am Anwendungscode.

**Begründung:** Damit sind Icon-Zentrierung und das responsive Rasterverhalten sowohl in der Firefox-Desktop-Simulation als auch mit Firefox und Chrome auf einem echten Android-Gerät bestätigt. Weitere Geräte, Screenreader und die übrige Browser-Matrix bleiben wie angekündigt für spätere Tests offen.

## T14-9: Orca-Beobachtung bei ArrowUp

**Entscheidung:** Die Orca-Rückmeldung wird als Teilerfolg und separater Klärungspunkt dokumentiert: Texte und Feldinhalte werden sauber gelesen, bei ArrowUp ab Zeile 3/Spalte 2 wurde jedoch Zeile 2/Spalte 1 gemeldet. Der Anwendungscode subtrahiert bei ArrowUp genau eine Spaltenbreite; nur Home springt an den Zeilenanfang, und nach einer Eingabe wird der Fokus am selben Index wiederhergestellt. Ein neuer Controller-Test durchläuft Eingabe und Neu-Rendern in einem 6×6-Raster und bestätigt den Übergang von Index 13 (Zeile 3/Spalte 2) zu Index 7 (Zeile 2/Spalte 2), nicht zu Index 6. Am Anwendungscode wird daher vorerst nichts geändert.

**Begründung:** Der DOM-Test kann ein Abfangen oder eine eigene Cursorbewegung durch Orca nicht abbilden. Vor einer Änderung an ARIA-Rollen oder Tastaturbehandlung muss unterschieden werden, ob der sichtbare Fokusring tatsächlich in Spalte 1 springt oder nur Orcas Lesocursor beziehungsweise Ansage abweicht. Ein voreiliger Wechsel zu `role='application'` oder eine weitere Tastenabfangung könnte die bisher sauberen Feldansagen verschlechtern.

## T14-10: Orca-Standardeinstellungen und kontrollierter Gegencheck

**Entscheidung:** Der Einstellungenscreenshot wird mit **Caret-Navigation AN**, **automatischem Fokus-Modus AUS** und **Layout-Modus AN** dokumentiert. Der sichtbare Hilfetext beschreibt, dass Caret-Navigation Pfeiltasten, Pos1 und Ende selbst verarbeitet; der automatische Fokus-Modus würde beim Navigieren in Formularfelder oder andere interaktive Elemente in den Fokus-Modus wechseln. Diese Kombination ist eine plausible Erklärung für die abweichende Zielspalte, aber noch keine bestätigte Ursache.

Der Gegencheck aktiviert zuerst nur den automatischen Fokus-Modus. Bleibt der Befund bestehen, wird danach zusätzlich die Caret-Navigation deaktiviert. Der Layout-Modus bleibt unverändert, und pro Lauf werden sichtbarer Fokusring sowie angesagte Zeile/Spalte notiert. Am Anwendungscode wird weiterhin nichts geändert.

**Begründung:** Die schrittweise Änderung jeweils einer Einstellung trennt Orcas eigene Caret-Navigation von der Fokusübernahme durch die Website. So lässt sich erkennen, ob die Web-Logik die Pfeiltaste überhaupt erhält, ohne die bisher funktionierenden Screenreader-Ansagen durch eine vorschnelle ARIA-Änderung zu gefährden.

## T14-11: Schritt 1 und möglicher Fokusverlust beim Grid-Rendern

**Entscheidung:** Schritt 1 mit aktiviertem automatischem Fokus-Modus hat das ArrowUp-Verhalten nicht verändert. Für Schritt 2 wird jetzt bei weiterhin aktiviertem Fokus-Modus und unverändertem Layout-Modus die Caret-Navigation deaktiviert. Der zusätzlich gemeldete, nicht direkt reproduzierbare Sprung aus dem Grid auf einen Button darüber beim Ausfüllen wird separat festgehalten; ohne Orca ist das Verhalten normal.

Bei jeder eigenen Eingabe ruft `handleCellClick` derzeit `render(index)` auf. `renderGrid` ersetzt mit `container.replaceChildren(scroll)` den gesamten Grid-Container, bevor der Fokus am selben Index wiederhergestellt wird. Dadurch wird der zuvor fokussierte Button entfernt; ein Verlust von Orcas virtuellem Cursor ist deshalb neben der Tastenabfangung ein eigener, noch unbewiesener möglicher Faktor. Nach Schritt 2 wird bei weiterem Fokusverlust geprüft, ob Zellen stattdessen im bestehenden DOM aktualisiert werden können.

**Begründung:** Die Beobachtung darf nicht monokausal Orca zugeschrieben werden. Der Einstellungstest klärt zuerst, ob Pfeiltasten die Website erreichen; der DOM-Austausch ist ein separater möglicher Auslöser für Sprünge beim Ausfüllen. Eine Umstellung auf In-place-Aktualisierung erfolgt erst nach diesem Befund und mit Regressionstests für Fokus, Historie und Konflikte.

## T14-12: In-place-Aktualisierung nach reproduzierbarem Sprung zu „Hinweis“

**Entscheidung:** Schritt 2 mit deaktivierter Caret-Navigation, weiterhin aktiviertem automatischem Fokus-Modus und unverändertem Layout-Modus zeigte weiterhin Zeilenanfänge bei Pfeil auf/ab. Direkt nach einer Eingabe führte ArrowUp nun reproduzierbar zum Button „Hinweis“. Eigene Eingaben verwenden deshalb `updateCellInput` statt des vollständigen `render(index)`: Alte Konfliktmarkierungen werden wie bisher entfernt, `updateGridCell` aktualisiert Wert, Symbol, Marker und ARIA-Label der betroffenen vorhandenen Zelle, Controls und Fokus werden am selben Button aktualisiert. Vollständige Renderings bleiben für Initialisierung, Undo und Reset bestehen.

Ein neuer Controller-Test weist nach, dass nach einer Eingabe alle 36 Button-Objekte identisch bleiben, während Wert, Symbol, ARIA-Label und Fokus aktualisiert werden. Die vorhandenen Tests für Eingabezyklus, Konflikte, Hinweise, Timer, Undo und Reset bleiben grün.

**Begründung:** Der Fix adressiert den konkret rekonstruierbaren Entfernungspunkt des fokussierten DOM-Knotens, statt Orca pauschal die Schuld zu geben. Er beweist noch nicht, dass jede Pfeilnavigation unter Orca korrekt ist. Der Retest muss Sprung zu „Hinweis“, Zielspalte und Ansage des neuen Feldinhalts prüfen; bei weiterem Zeilenanfang ohne vorherige Eingabe ist der Layout-Modus der nächste separate Faktor.

## T14-13: Positiver Orca-Retest und priorisierte Restliste

**Entscheidung:** Der Retest nach der In-place-Umstellung bestätigt vorgelesene Zellen und Feldänderungen sowie spaltenerhaltende Pfeilnavigation ohne Sprünge an den Zeilenanfang oder zum Button „Hinweis“. Die aktuellen Einstellungen sind **Caret-Navigation AUS**, **automatischer Fokus-Modus AN**, **automatischer dauerhafter Fokus-Modus für Webanwendungen AN**, **Layout-Modus AN**, **Strukturnavigation AUS**, **Tabellennavigation AN** und **leere Zellen überspringen AUS**. Browser und Version wurden nicht genannt. Der Erfolg wird deshalb der Kombination aus Code-Fix und Einstellungen zugeschrieben, nicht isoliert nur dem Code.

NVDA unter Windows 11 wird wegen der Reparatur des Dual-Boots ausdrücklich ganz an das Ende verschoben. Offen bleiben der übrige Orca-Zentralablauf einschließlich Browser-/Versionsangabe, VoiceOver auf dem iPhone sowie weitere Browser und physische Geräte. macOS und iPad sind mangels Hardware nicht testbar. T-15 bleibt vorerst nicht gestartet; seine Umsetzung erfordert die Bereitstellung von T-14 und eine ausdrückliche Freigabe für Playwright als Dev-Abhängigkeit sowie die Browser-Installationen.

**Begründung:** Die positive Teilabnahme darf nicht als vollständige T-14-Abnahme oder als vergessene NVDA-Prüfung interpretiert werden. Die priorisierte Restliste erhält die offenen Nachweise, während andere Tasks nach den vorhandenen Abhängigkeits- und Freigaberegeln vorbereitet werden können.

## T14-14: Orca- und Firefox-Umgebung ergänzt

**Entscheidung:** Der positive Orca-Lauf wird mit **Orca 51.2-1.fc45 (updates)** und **Firefox 162.0.2 unter Fedora 45 (nativ, nicht Flatpak)** dokumentiert. Die Matrix enthält damit die zuvor fehlende Browser- und Versionsangabe; am Code ändert sich durch diese Ergänzung nichts.

**Begründung:** Version, Distribution und native Installation machen den positiven Teilerfolg reproduzierbar und verhindern, dass er pauschal für andere Browser oder Orca-Versionen angenommen wird.

## T14-15: Sofortige Eingabeansage unter VoiceOver

**Entscheidung:** VoiceOver auf dem iPhone las Felder korrekt, meldete nach der In-place-Eingabe zunächst jedoch „leer“ oder den alten Wert, bis der Fokus weg und zurück bewegt wurde. Die In-place-Aktualisierung bleibt bestehen. `getInputStatusPrefix` ergänzt die vorhandene Konflikt-Wartemeldung nach eigener Eingabe um Zeile, Spalte und neuen Wert; die Statusregion erhält zusätzlich `aria-atomic="true"`. Ein Test durchläuft Raupe, Schmetterling und leer und prüft die vollständigen Meldungen. Der iPhone-Retest und ein Orca-Regressionstest bleiben offen.

**Begründung:** Eine geänderte Accessible Name eines fokussierten, nicht ersetzten Buttons wird nicht von jedem Screenreader sofort neu angesagt. Die einzelne bestehende polite Statusregion vermeidet weitere Live-Regionen und erhält DOM-Identität, Fokus und Debounce. Der Fix gilt erst nach den Geräte-Retests als bestätigt.

## T14-16: Finale Screenreader-Retests und Merge von PR #14

**Entscheidung:** Der Retest auf **iPhone 17 mit iOS 27.3.1 (aktuellste verfügbare Version) und Safari** bestätigt saubere Ausgabe direkt nach Feldänderungen. Auch **Orca verarbeitet die erweiterte Live-Region problemlos**. PR #14 ist als Merge-Commit `8b019a1` in `main` übernommen; dieses abschließende Protokoll wird auf einem Follow-up-Branch vom aktuellen `main` geführt.

Der Merge bestätigt die Code-Lieferung, nicht die vollständige manuelle T-14-Abnahme. Offen bleiben der übrige Orca-Zentralablauf, weitere VoiceOver-, Browser- und Geräte-Checks; NVDA bleibt bis nach der Windows-Reparatur ans Ende verschoben, macOS/iPad sind nicht testbar. T-15 ist nicht gestartet und benötigt weiter eine ausdrückliche Freigabe für Playwright als Dev-Abhängigkeit sowie die Browser-Installationen.

**Begründung:** Die beiden Fixes sind in den genannten Umgebungen bestätigt, ohne daraus eine pauschale Abnahme aller Screenreader und Browser abzuleiten. Der Follow-up-Branch erhält die Merge-Historie und macht die verbleibenden Nachweise für die nächste Task-Entscheidung sichtbar.

## T15-1: Deterministische Playwright-E2E-Tests gegen den Produktions-Build

**Entscheidung:** `@playwright/test` 1.66.1 wird als Dev-Abhängigkeit geführt. Drei Projekte mit jeweils neun Tests prüfen insgesamt 27 zentrale Abläufe in Chromium 161, Firefox 162.0.1 und WebKit 27.2. `Math.random` und die Playwright-Uhr werden pro Seite injiziert; Katalogdaten werden real geladen und Lösungs-Klickenfolgen zur Laufzeit mit dem vorhandenen, unit-getesteten Solver berechnet, ohne Lösungsdateien abzulegen. `npm run test:e2e` erzeugt den Produktions-Build und startet `tools/e2e-server.mjs` ausschließlich auf `127.0.0.1:5173`. Der Server liefert nur Dateien aus `dist/` und wird nach dem Lauf beendet. Die CI-Integration bleibt T-16; ein zusätzliches Cache-Volume ist vorerst nicht eingerichtet.

**Begründung:** Feste Zufallswerte und Uhren machen Auswahl, Daily-Wechsel, Timer und 2000-ms-Debounce reproduzierbar. Der Produktions-Build nähert die Tests dem späteren statischen Deployment an. Die Umstellung auf den kleinen Node-Staticserver reagiert auf konkret beobachtete Vite-Zombie-Locks in der Sandbox, ohne Lock-Prüfungen zu umgehen oder eine weitere Abhängigkeit einzuführen. Die erfolgreichen Läufe ersetzen keine manuellen nativen Screenreader- oder Geräte-Checks.

## T16-1: Checks-Workflow ohne GitHub-Pages-Deployment

**Entscheidung:** `.github/workflows/checks.yml` wird für `pull_request` und `push` auf `main` mit ausschließlich `contents: read` eingerichtet. Der Job verwendet Node.js 22 und führt `npm ci`, `npm run check`, `npx playwright install --with-deps chromium firefox webkit` und `npm run test:e2e` aus. Es gibt kein npm-/Browser-Caching und keine Pages-, Deployment- oder ID-Token-Schritte. Die administrative Actions-API wird nicht erneut aufgerufen; die bereits bestätigten Repository-Einstellungen bleiben unverändert. YAML-Struktur sowie 183 Unit-Tests und 27 E2E-Tests sind lokal erfolgreich, der erste GitHub-Lauf wird mit dem zugehörigen PR geprüft.

**Begründung:** Der freigegebene Umfang umfasst nur Checks. Leserechte und das Fehlen von Deployment-Schritten verhindern eine stillschweigende produktive Veränderung. GitHub Pages, Base-Path-Anpassungen und veröffentlichende Konfiguration bleiben einer separaten ausdrücklichen Freigabe vorbehalten.

## T16-2: Erster GitHub-Actions-Lauf erfolgreich

**Entscheidung:** Der Lauf `53206686506` des Workflows `Checks` auf PR #17 ist nach 3 min 7 s mit `success` abgeschlossen. Die Logs bestätigen 183 Unit-Tests, den Produktions-Build, die Aktualität aller 76 Katalogdateien und 27 erfolgreiche Playwright-Tests. Damit ist die `pull_request`-Auslösung real verifiziert; der `push`-Lauf auf `main` folgt erst nach dem Merge. Die Dokumentationsergänzung um diesen Nachweis erhält einen eigenen Kontrolllauf. Es wurde kein Deployment ausgeführt.

**Begründung:** Der erfolgreiche GitHub-Lauf belegt die CI-Integration zusätzlich zur lokalen Ausführung, ohne daraus einen bereits erfolgten `main`-Lauf oder eine Pages-Veröffentlichung abzuleiten.

## T16-3: Actions auf Node.js 24 aktualisieren

**Entscheidung:** Der `push`-Lauf `53207670067` auf `main` ist nach 2 min 44 s erfolgreich und bestätigt damit auch den `push`-Trigger. Seine Annotation meldet jedoch, dass `actions/checkout@v4` und `actions/setup-node@v4` das deprecated Node.js 20 verwenden und auf Node.js 24 gezwungen werden. Beide Actions werden deshalb auf **v5** aktualisiert. Trigger, `contents: read`, Node.js 22 für die Anwendung, sämtliche Testkommandos und der Verzicht auf Deployment bleiben unverändert. Der Follow-up erhält einen eigenen GitHub-Lauf.

**Begründung:** Die Aktualisierung beseitigt eine konkrete Deprecation-Warnung und vermeidet künftige Brüche durch die Abschaltung des alten Action-Runtimes, ohne Berechtigungen oder den freigegebenen Checks-Umfang zu erweitern. GitHub Pages bleibt unangetastet.

## T16-4: Bedingtes GitHub-Pages-Deployment

**Entscheidung:** Nach ausdrücklicher Nutzerfreigabe erhält `vite.config.ts` für `mode === 'pages'` die Base `/puzzle-games/`; der normale Build und die bisherigen E2E-Tests bleiben auf `/`. `npm run build:pages` erzeugt den Pages-Build. Der vorhandene `checks`-Job bleibt auf `contents: read` beschränkt. Ein separater `pages`-Job läuft ausschließlich bei `push` auf `main`, benötigt `needs: checks` und erhält jobbezogen `contents: read`, `pages: write` und `id-token: write`. Nach Checkout, Node.js 22 und `npm ci` werden `actions/configure-pages@v6.0.0`, `npm run build:pages`, `actions/upload-pages-artifact@v5.0.1` und `actions/deploy-pages@v5.0.1` ausgeführt. Die Umgebung heißt `github-pages`; gleichzeitige Deployments werden serialisiert. Pull Requests erhalten keinen Deployment-Job. `tools/e2e-server.mjs` akzeptiert optional `E2E_BASE_PATH=/puzzle-games` und entfernt diesen Präfix vor der vorhandenen `dist/`-Pfadprüfung; ohne die Variable bleibt das bisherige Root-Verhalten unverändert.

**Begründung:** Die Projektseite benötigt den Base-Pfad, während der relative Katalogaufruf `./catalog` darunter weiterhin funktioniert. `needs: checks` verhindert eine Veröffentlichung ohne erfolgreiche Tests. Die erhöhten Rechte sind auf den einzelnen Pages-Job begrenzt. Die festgelegten Pages-Actions verwenden Node.js 24 beziehungsweise eine aktuelle gepinnte Upload-Action und vermeiden die bereits behobene Node-20-Warnung. Der Nutzer hat Pages manuell auf **GitHub Actions** umgestellt; `configure-pages` aktiviert Pages nicht selbst, weil dies mit dem normalen `GITHUB_TOKEN` nicht zulässig ist.

**Verifikation:** `npm run check` ist mit 183 Tests in 26 Dateien, Produktions-Build und 76 aktuellen Katalogdateien erfolgreich. `npm run test:e2e` besteht mit 27 Tests in Chromium, Firefox und WebKit. Der Pages-Build wurde zusätzlich über `E2E_BASE_PATH=/puzzle-games` auf Loopback geprüft: Chromium lädt die Anwendung mit 36 Zellen und den Katalog mit 75 Gruppen, alle Ressourcen bleiben unter `/puzzle-games/`; `/` liefert 404, ein kodierter Pfad-Ausbruch 403 und POST 405. Der anschließende Remote-Nachweis ist in T16-5 dokumentiert.

## T16-5: Pages-Deployment und Produktionsabruf bestätigt

**Entscheidung:** PR #19 ist als Merge-Commit `ab06ad30b79338d5c6394b549cc00a2b768e3662` gemergt. Der zugehörige `main`-Lauf `53269450886` ist erfolgreich abgeschlossen; sowohl der Job `Typecheck, Unit, Build und E2E` als auch der Job `GitHub Pages` einschließlich Build, Artefakt-Upload und Veröffentlichung haben `success` gemeldet. Die Produktionsseite ist unter `https://elvith-de.github.io/puzzle-games/` erreichbar.

**Verifikation:** Die öffentliche HTTP-Prüfung liefert für HTML und JavaScript HTTP 200 und verweist auf Assets unter `/puzzle-games/assets/`. Der öffentliche Katalog `catalog/index.json` enthält Version 1, 750 Rätsel und 75 Gruppen. Auch die Playwright-API erhält für die Produktionsseite HTTP 200. Der Nutzer bestätigt zusätzlich den Aufruf in einem echten Browser. Ein direkter Chromium-Prozess aus der Sandbox scheiterte dagegen mit `ERR_EMPTY_RESPONSE` in der dortigen Proxy-/Netzwerkumgebung; dieser fehlgeschlagene Sandbox-Versuch wird nicht als erfolgreicher Browsernachweis gewertet und erfordert keine Anwendungsänderung.

**Begründung:** Damit sind die T-16-Abnahmepunkte für Checks, Deployment, Base-Pfad und Katalogabruf erfüllt. T-17 bleibt ein separater Release-Review und wird nicht allein durch diesen Deployment-Nachweis gestartet.

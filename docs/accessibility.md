# Accessibility- und Browser-Audit

## Status und Grenze

Dieser Stand dokumentiert die automatisierten Unit-, DOM-, CSS- und Playwright-Prüfungen sowie die noch offene manuelle Abnahme. In der Entwicklungssandbox sind Browser für Playwright installiert, aber kein NVDA, Orca oder VoiceOver. Die automatisierten Tests ersetzen daher keine echte Screenreader- oder Geräte-Matrix. T-14 ist manuell **noch nicht vollständig abgenommen**.

## Automatisierte Nachweise

| Bereich | Ergebnis im Code | Automatisierter Nachweis |
| --- | --- | --- |
| Grid-Tastatur | Ein Roving-Tabindex; Pfeiltasten, Home/End und Strg+Home/End; ArrowUp bleibt in derselben Spalte und Eingaben erhalten die Button-Identität | `tests/unit/grid-dom.test.ts`, `tests/unit/game-controller.test.ts`, `tests/e2e/free-game.spec.ts` |
| Mobile Anordnung | Gruppierte Auswahlfelder, Icon-Header, native einklappbare Spielhilfe und fraktionale Raster mit 36-px-Mindestbreite; visuelle Wirkung in Firefox-Desktop-Simulation sowie Firefox und Chrome auf Android bestätigt, weitere Geräte offen | `tests/unit/style.test.ts`, `tests/e2e/responsive.spec.ts` |
| Native Aktivierung | Eigene Felder bleiben native Buttons; Enter und Leertaste werden nicht vom Navigations-Handler abgefangen | `tests/unit/grid-dom.test.ts` |
| ARIA-Struktur | Group mit nativen Buttons statt unvollständigem Grid ohne Rows; Positionsangaben bleiben in deutschen Labels | `tests/unit/grid-dom.test.ts` |
| Feldansagen | Zeile, Spalte, Wert und Herkunft; eigene Felder nennen Enter/Leertaste; Vorgaben verwenden `aria-disabled` | `tests/unit/grid-dom.test.ts`, `tests/unit/grid-view.test.ts` |
| Fokus | Drei Pixel `:focus-visible`; eigene Zellregel mit gleicher Spezifität und späterer Position nach Konflikt-/Hint-Regeln; Fokus-Restore mit `preventScroll` | `tests/unit/style.test.ts`, `tests/unit/game-controller.test.ts` |
| Hinweise | Ziel, Symbol und Erklärung im Zell-Label und in der polite Live-Region; Marker ist nicht allein farblich | `tests/unit/hint-marker.test.ts`, `tests/unit/game-controller-session.test.ts` |
| Konflikte | `aria-description` am Feld und deutsche Statusmeldung in der Live-Region | `tests/unit/game-controller.test.ts` |
| Reset | Beschriebene Gruppe, Alert-Text, Abbrechen und Escape ohne Zustandsänderung; Fokus-Rückgabe | `tests/unit/game-controller-session.test.ts` |
| Theme | Zugänglicher Name enthält System-/Hell-/Dunkel-Zustand und Aktion; mobil zeigen A/☀/☾ denselben Präferenzzustand als Icon | `tests/unit/theme-dom.test.ts`, `tests/unit/style.test.ts` |
| Timer | `role='timer'` mit `aria-live='off'` gegen sekündliche Screenreader-Unterbrechungen; Abschluss und Status bleiben live | `src/main.ts`, Controller-Tests |
| Reduzierte Bewegung | `prefers-reduced-motion: reduce` entfernt die Animation; Symbol und Textauswertung bleiben | `tests/unit/style.test.ts` |
| Persistenz und Fehler | Lade-, Restore-, Katalog- und Speicherzustände haben deutsche Statustexte | Free-/Daily-/Persistence-Tests, `tests/e2e/free-game.spec.ts`, `tests/e2e/daily.spec.ts` |

### Automatisierte Browser-Abdeckung ab T-15

`npm run test:e2e` führt 27 Tests in Chromium 161, Firefox 162.0.1 und WebKit 27.2 aus. Geprüft werden Free Game, Daily und Mitternachtswechsel, Eingabe und Tastatur, 2000-ms-Debounce, Undo/Reset, Hinweise, IndexedDB-Persistenz, Abschluss, mobile Viewports und internes Scrollen großer Raster. Die Tests verwenden den Produktions-Build und einen Server ausschließlich auf `127.0.0.1`. Sie sind keine manuelle Bestätigung für native Screenreader, physische Geräte oder die übrigen Browser-Versionen. Dieselbe Suite ist mit `.github/workflows/checks.yml` zusätzlich für Pull Requests und Pushes auf `main` hinterlegt; der PR-Lauf `53206686506` hat 183 Unit-Tests und 27 E2E-Tests erfolgreich bestätigt.

### Kontraste

`tests/unit/contrast.test.ts` liest die Farbvariablen direkt aus `src/style.css` und berechnet die relativen Luminanzen. Gefordert sind 4,5:1 für normalen Text und 3:1 für die geprüften Fokus-, Konflikt- und Linienflächen.

| Theme | Kleinstes geprüftes Textverhältnis | Kleinstes geprüftes Nicht-Text-Verhältnis |
| --- | ---: | ---: |
| Hell | 7,05:1 | 4,51:1 |
| Dunkel | 8,12:1 | 5,62:1 |

Deaktivierte Bedienelemente sind von den Textkontrast-Anforderungen ausgenommen; ihr Zustand wird zusätzlich über `disabled` und den Cursor vermittelt.

### Touch und responsive Nutzung

- Buttons und Selects haben `min-height: 2.75rem` (44 px bei einer Root-Schriftgröße von 16 px). Auch die Summary der einklappbaren Spielhilfe erreicht diese Höhe.
- Auf mobilen Viewports stehen Feldformat und Schwierigkeit nebeneinander; der Spielmodus bleibt eine kompakte Zeile.
- Desktop-Zellen verwenden weiter `clamp(2.25rem, 4vw, 3rem)`, also 36–48 px.
- Mobile Raster verwenden `minmax(2.25rem, 1fr)` und quadratische Zellen: Kleine Raster füllen die verfügbare Breite und werden größer; große Raster behalten ab 36 px pro Zelle das horizontale Scrollen. Die WCAG-2.2-Mindestgröße von 24 px wird eingehalten, die optionale 44-px-Empfehlung aber bei großen Rastern auf schmalen Viewports nicht durchgehend erreicht.
- Große Raster besitzen einen eigenen fokussierbaren horizontalen Scrollcontainer.
- Die mobilen Regeln sind auf höchstens 40 rem ausgelegt. Die genannte Icon- und Rasterdarstellung ist mit Firefox und Chrome auf dem getesteten Android-Gerät bestätigt; weitere physische Geräte und vollständige Touch-Abläufe bleiben offen.

## Manuelle Zwischenrückmeldung

- Die Tastaturbedienung wurde mit Chrome und Firefox unter Linux getestet und funktioniert.
- Orca liest Texte sowie Felder mit Inhalt bei der Navigation sauber vor. Bei der ursprünglichen Beobachtung von ArrowUp ab Zeile 3/Spalte 2 wurde Zeile 2/Spalte 1 gemeldet; der spätere positive Retest ist unten dokumentiert.
- Die ursprünglichen Standardeinstellungen sind **Caret-Navigation AN**, **automatischer Fokus-Modus AUS** und **Layout-Modus AN**. Der eingeblendete Hilfetext sagt, dass Caret-Navigation Pfeiltasten, Pos1 und Ende selbst verarbeitet und der automatische Fokus-Modus in interaktive Elemente wechseln würde. Das ist eine plausible Erklärung, aber noch keine bestätigte Ursache.
- Schritt 1 mit aktiviertem automatischem Fokus-Modus zeigte dasselbe Verhalten. Zusätzlich wurde ein nicht direkt reproduzierbarer Sprung aus dem Spielfeld auf einen Button darüber beim Ausfüllen gemeldet; ohne Orca läuft alles wie gewohnt. Da jede Eingabe das komplette Grid-DOM ersetzt und den Fokus danach wiederherstellt, ist auch ein Verlust von Orcas virtuellem Cursor beim Neu-Rendern ein möglicher Faktor.
- Schritt 2 mit deaktivierter Caret-Navigation, weiterhin aktiviertem Fokus-Modus und unverändertem Layout-Modus zeigte weiterhin Zeilenanfänge bei Pfeil auf/ab. Direkt nach einer Eingabe führte ArrowUp nun reproduzierbar zum Button „Hinweis“. Die Eingabe wurde deshalb auf eine In-place-Aktualisierung der betroffenen Zelle im vorhandenen Button umgestellt.
- Der folgende Retest ist positiv: Zellen und ihre Änderungen werden vorgelesen, die Pfeilnavigation springt wie erwartet in derselben Spalte, und es gibt weder Sprünge an den Zeilenanfang noch zum Button „Hinweis“. Die aktuellen Screenshots zeigen **Caret-Navigation AUS**, **automatischen Fokus-Modus AN**, **automatischen dauerhaften Fokus-Modus für Webanwendungen AN**, **Layout-Modus AN**, **Strukturnavigation AUS**, **Tabellennavigation AN** und **leere Zellen überspringen AUS**. Der positive Lauf verwendete **Orca 51.2-1.fc45 (updates)** mit **Firefox 162.0.2 unter Fedora 45 (nativ, nicht Flatpak)**; der Erfolg gilt für die Kombination aus In-place-Fix und diesen Einstellungen, nicht als isolierter Beweis nur für den Code.
- VoiceOver auf dem iPhone las Felder korrekt, meldete nach der In-place-Eingabe zunächst jedoch „leer“ oder den alten Wert; erst ein Fokuswechsel und Zurückkehren zeigte den neuen Inhalt. Die bestehende polite Statusregion wurde deshalb um Zeile, Spalte und neuen Wert mit `aria-atomic="true"` erweitert.
- Der Retest auf **iPhone 17 mit iOS 27.3.1 (aktuellste verfügbare Version) und Safari** bestätigt nun saubere Ausgabe direkt nach der Änderung. Auch **Orca verarbeitet die erweiterte Live-Region problemlos**.
- Das horizontale Scrollen des Spielfelds wurde mit Firefox unter Android getestet und funktioniert.
- Der ursprüngliche Screenshot zeigte ein großes Menü, wodurch das Spiel zunächst außerhalb des initialen Viewports lag.
- Die erste Kompaktänderung wurde auf Android visuell als besser beurteilt; 320 px wurden auf dem Gerät nicht explizit eingestellt.
- In Firefox Desktop wurden 320 px und ein simuliertes Pixel 8/9 mit 412 px geprüft. Layout und breites 6×6-Raster wurden als gut beurteilt; das Theme-Icon saß zunächst zu hoch und sitzt nach der Flex-Korrektur optisch richtig.
- Mit Firefox und Chrome auf einem echten Android-Gerät sitzt das korrigierte Theme-Icon ebenfalls optisch richtig. Ein 6×6-Raster wird größer dargestellt, und ein 14×14-Raster scrollt weiterhin horizontal.
- macOS und iPad können mangels Geräten nicht getestet werden. NVDA unter Windows 11 ist wegen der Reparatur des Windows-Dual-Boots ausdrücklich **ans Ende verschoben**. Weitere VoiceOver-Checks auf dem iPhone für Touch, große Raster, Gesten und Rotor bleiben offen; vor diesen Tests ist zu prüfen, ob die Geräteverwaltung als Firmengerät Bedienungshilfen einschränkt. Der übrige Orca-Zentralablauf und die Browser-Matrix bleiben ebenfalls offen.

## Offene manuelle Abnahme

Die folgenden Punkte sind **OFFEN** oder nur **TEILWEISE BESTANDEN**, nicht vollständig abgenommen. Version, Datum und Testergebnisse müssen beim jeweiligen Lauf ergänzt werden.

| Umgebung | Erforderlicher Check | Status |
| --- | --- | --- |
| Chrome und Firefox unter Linux | Zentrale Tastaturbedienung | TEILWEISE BESTANDEN: Tastatur funktioniert; übrige Abläufe und Screenreader OFFEN |
| Orca 51.2-1.fc45 mit Firefox 162.0.2 unter Fedora 45 (nativ) | Vollständiger zentraler Screenreader-Ablauf (Group, Buttons, Live-Regionen) | TEILWEISE BESTANDEN: Zellen, Änderungen, Pfeilnavigation und Live-Eingabeansagen BESTANDEN; übriger Zentralablauf OFFEN |
| Firefox Desktop, responsive Simulation mit 320 px und Pixel 8/9 mit 412 px | Layout, breites 6×6-Raster und Theme-Icon | Layout, Raster und Icon-Zentrierung in Simulation BESTANDEN; keine echte Gerätemessung |
| Firefox und Chrome auf einem echten Android-Gerät | Horizontales Scrollen, Kompaktansicht, Theme-Icon und Rasterbreite | BESTANDEN: Icon optisch richtig, 6×6 größer und 14×14 weiter horizontal scrollbar; 320 px nicht explizit eingestellt |
| Aktuelles NVDA mit Firefox und Chrome unter Windows 11 | Vollständiger zentraler Tastatur- und Screenreader-Ablauf | AUF ENDE VERSCHOBEN: Windows-Dual-Boot muss zuerst repariert werden |
| Aktuelles VoiceOver mit Safari unter macOS | Group-, Button-, Live-Region- und Rotor-Ansagen | NICHT TESTBAR: kein Mac und keine sonstige Apple-Hardware verfügbar |
| VoiceOver mit Safari auf einem iPad | Touch, scrollbare große Raster, Gesten und Ansagen | NICHT TESTBAR: kein iPad verfügbar |
| VoiceOver mit Safari auf iPhone 17, iOS 27.3.1 | Touch, scrollbare große Raster, Gesten und Ansagen | TEILWEISE BESTANDEN: Felder und sofortige Eingabeansagen BESTANDEN; übrige Touch-, Raster-, Gesten- und Rotor-Checks OFFEN; Geräteverwaltung prüfen |
| Aktuelle Edge- und Safari-Versionen sowie vollständige Chrome-/Firefox-Matrix | Tastatur, sichtbarer Fokus, Kontraste und keine blockierenden Darstellungsfehler | OFFEN |
| Mobile Viewports ab 320 px sowie Desktop | Kompaktansicht, initialer Viewport, Theme-Icon, kleine/große Raster, Touch-Größen und Fokus ohne Clipping | 320/412 px in Desktop-Simulation sowie Firefox und Chrome auf echtem Android einschließlich Icon, 6×6 und 14×14 BESTANDEN; weitere Geräte OFFEN |

**Priorisierte Restliste:** Weiterzuführen sind der übrige Orca-Zentralablauf, die übrigen VoiceOver-Checks auf dem iPhone sowie weitere Browser und physische Geräte. **NVDA unter Windows 11 wird erst nach der Systemreparatur ganz am Ende nachgeholt.** macOS und iPad sind wegen fehlender Hardware ausdrücklich nicht testbar und keine vergessenen Checks.

**Merge-Stand:** PR #14 ist als `8b019a1` gemergt. Die positiven Retests bestätigen die genannten Fixes; die Restliste bleibt für weitere Tasks bestehen und ist durch den Merge nicht als vollständig abgenommen zu verstehen.

### Manueller Standardablauf

1. Ausschließlich mit Tab, Shift+Tab, Pfeiltasten, Enter/Leertaste und Escape starten. Modus, Format, Schwierigkeit und „Rätsel starten“ müssen erreichbar und verständlich benannt sein.
2. In das Raster wechseln. Der Scrollcontainer und genau eine Zelle sind Tab-Stationen. Pfeiltasten bewegen den Fokus; Enter/Leertaste zyklisiert nur eigene Felder. Vorgaben verändern sich nicht. Mit Orca wurden nach dem In-place-Fix in der dokumentierten Einstellungskombination Zellen, Änderungen und spaltenerhaltende Pfeilnavigation positiv bestätigt. Auf iPhone 17 mit iOS 27.3.1 und Safari wurde die sofortige Ansage geänderter Werte bestätigt; auch der Orca-Regressionstest der Live-Region ist unproblematisch. Die übrigen zentralen Abläufe in den folgenden Schritten bleiben manuell zu prüfen.
3. Einen Hinweis auslösen. Ziel, Symbol und Erklärung müssen einmal verständlich angekündigt werden, ohne das Feld automatisch zu verändern.
4. Einen Konflikt erzeugen. Nach zwei Sekunden müssen Feldbeschreibung und Live-Meldung denselben Sachverhalt nennen.
5. Undo ausführen. Reset zuerst abbrechen und mit Escape schließen: Der Spielstand bleibt unverändert und der Fokus kehrt zum Reset-Button zurück. Erst die Bestätigung setzt zurück.
6. Das Tagesrätsel öffnen. Format- und Schwierigkeitsauswahl sind ausgeblendet; Berliner Datum, Format und Abschlussstatus werden verständlich ausgegeben.
7. Das Theme wechseln und die Seite neu laden. Zugänglicher Name, sichtbarer Zustand und gespeicherte Präferenz müssen übereinstimmen.
8. Ein 14×14-Raster auf schmalem Viewport prüfen. Horizontaler Scrollbereich, Fokus-Rahmen und Abschlussrahmen dürfen nicht abgeschnitten werden.
9. `prefers-reduced-motion: reduce` aktivieren und einen Abschluss auslösen. Keine Bewegung; Zeit, Züge und Hinweise bleiben lesbar.
10. Den freien und den Daily-Spielstand nach einem Reload fortsetzen. Feld, Historie, Zähler, Timer und Daily-Marker müssen mit den Ansagen übereinstimmen.
11. Die in der Desktop-Simulation sowie mit Firefox und Chrome auf echtem Android bestätigten Darstellungen auf weiteren Geräten und Viewports prüfen: Das Icon bleibt optisch mittig, ein 6×6-Raster wird größer und ein 14×14-Raster scrollt horizontal. Auswahlfelder und Fokusrahmen dürfen nicht verrutscht, überlappt oder abgeschnitten sein.

## Bekannte Beobachtungen und Retests

Die minimale Zellgröße großer mobiler Raster bleibt 36 px und liegt damit unter der optionalen 44-px-Empfehlung, überschreitet aber die WCAG-Mindestgröße. Der Desktop-Clamp seit T-7 bleibt unverändert; mobil kommen fraktionale Tracks und quadratische Zellen hinzu. Die reale Touch-Nutzbarkeit muss auf weiteren Geräten beurteilt werden.

Der gemeldete Befund eines zu hohen initialen Menüs wurde durch gruppierte Auswahlfelder, geringere mobile Abstände und die standardmäßig eingeklappte Spielhilfe adressiert. Layout, breites 6×6-Raster und Theme-Icon wurden in Firefox-Simulationen bei 320 und 412 px positiv beurteilt. Mit Firefox und Chrome auf einem echten Android-Gerät sitzt das Icon ebenfalls optisch richtig, 6×6 wird größer dargestellt und 14×14 scrollt weiterhin horizontal. Weitere Geräte bleiben offen.

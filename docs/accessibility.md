# Accessibility- und Browser-Audit

## Status und Grenze

Dieser Stand dokumentiert die automatisierten T-14-Prüfungen und die noch offene manuelle Abnahme. In der Entwicklungssandbox sind weder ein Browser noch NVDA oder VoiceOver verfügbar. Die automatisierten DOM- und CSS-Tests ersetzen daher keine echte Screenreader- oder Browser-Matrix. T-14 ist mit diesem Stand **noch nicht vollständig abgenommen**.

## Automatisierte Nachweise

| Bereich | Ergebnis im Code | Automatisierter Nachweis |
| --- | --- | --- |
| Grid-Tastatur | Ein Roving-Tabindex; Pfeiltasten, Home/End und Strg+Home/End; Grenzen bleiben im Raster | `tests/unit/grid-dom.test.ts` |
| Mobile Anordnung | Gruppierte Auswahlfelder, zweispaltiges Mobile-Raster und native einklappbare Spielhilfe; visuelle Wirkung noch im Retest zu prüfen | `tests/unit/style.test.ts` |
| Native Aktivierung | Eigene Felder bleiben native Buttons; Enter und Leertaste werden nicht vom Navigations-Handler abgefangen | `tests/unit/grid-dom.test.ts` |
| ARIA-Struktur | Group mit nativen Buttons statt unvollständigem Grid ohne Rows; Positionsangaben bleiben in deutschen Labels | `tests/unit/grid-dom.test.ts` |
| Feldansagen | Zeile, Spalte, Wert und Herkunft; eigene Felder nennen Enter/Leertaste; Vorgaben verwenden `aria-disabled` | `tests/unit/grid-dom.test.ts`, `tests/unit/grid-view.test.ts` |
| Fokus | Drei Pixel `:focus-visible`; eigene Zellregel mit gleicher Spezifität und späterer Position nach Konflikt-/Hint-Regeln; Fokus-Restore mit `preventScroll` | `tests/unit/style.test.ts`, `tests/unit/game-controller.test.ts` |
| Hinweise | Ziel, Symbol und Erklärung im Zell-Label und in der polite Live-Region; Marker ist nicht allein farblich | `tests/unit/hint-marker.test.ts`, `tests/unit/game-controller-session.test.ts` |
| Konflikte | `aria-description` am Feld und deutsche Statusmeldung in der Live-Region | `tests/unit/game-controller.test.ts` |
| Reset | Beschriebene Gruppe, Alert-Text, Abbrechen und Escape ohne Zustandsänderung; Fokus-Rückgabe | `tests/unit/game-controller-session.test.ts` |
| Theme | Zugänglicher Name enthält System-/Hell-/Dunkel-Zustand und Aktion | `tests/unit/theme-dom.test.ts` |
| Timer | `role='timer'` mit `aria-live='off'` gegen sekündliche Screenreader-Unterbrechungen; Abschluss und Status bleiben live | `src/main.ts`, Controller-Tests |
| Reduzierte Bewegung | `prefers-reduced-motion: reduce` entfernt die Animation; Symbol und Textauswertung bleiben | `tests/unit/style.test.ts` |
| Persistenz und Fehler | Lade-, Restore-, Katalog- und Speicherzustände haben deutsche Statustexte | Free-/Daily-/Persistence-Tests |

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
- Zellen verwenden weiter `clamp(2.25rem, 4vw, 3rem)`, also 36–48 px. Damit wird die WCAG-2.2-Mindestgröße von 24 px eingehalten; die optionale 44-px-Empfehlung ist auf kleinen Viewports nicht durchgehend erreicht.
- Große Raster besitzen einen eigenen fokussierbaren horizontalen Scrollcontainer.
- Die mobilen Regeln sind auf höchstens 40 rem ausgelegt. Die tatsächliche Touch-Bedienung und Darstellung auf physischen Geräten bleibt offen.

## Manuelle Zwischenrückmeldung

- Die Tastaturbedienung wurde mit Chrome und Firefox unter Linux getestet und funktioniert.
- Das horizontale Scrollen des Spielfelds wurde mit Firefox unter Android getestet und funktioniert.
- Der Screenshot zeigte vor der Kompaktänderung ein großes Menü, wodurch das Spiel zunächst außerhalb des initialen Viewports lag. Die neue Anordnung adressiert diesen Befund, muss aber auf einem mobilen Gerät erneut geprüft werden.
- macOS konnte mangels Geräten nicht getestet werden. Screenreader-Checks, Windows, VoiceOver auf einem iPhone und die übrige Browser-Matrix bleiben offen; ein iPad steht nicht zur Verfügung.

## Offene manuelle Abnahme

Die folgenden Punkte sind **OFFEN** oder nur **TEILWEISE BESTANDEN**, nicht vollständig abgenommen. Version, Datum und Testergebnisse müssen beim jeweiligen Lauf ergänzt werden.

| Umgebung | Erforderlicher Check | Status |
| --- | --- | --- |
| Chrome und Firefox unter Linux | Zentrale Tastaturbedienung | TEILWEISE BESTANDEN: Tastatur funktioniert; übrige Abläufe und Screenreader OFFEN |
| Firefox unter Android | Horizontales Scrollen und kompakte mobile Anordnung | Scrollen BESTANDEN; Retest der Kompaktansicht OFFEN |
| Aktuelles NVDA mit Chrome und Edge unter Windows | Vollständiger zentraler Tastatur- und Screenreader-Ablauf | OFFEN |
| Aktuelles VoiceOver mit Safari unter macOS | Group-, Button-, Live-Region- und Rotor-Ansagen | OFFEN: keine Geräte verfügbar |
| VoiceOver mit Safari auf einem aktuellen iPhone | Touch, scrollbare große Raster, Gesten und Ansagen | OFFEN; iPad nicht verfügbar |
| Aktuelle Edge- und Safari-Versionen sowie vollständige Chrome-/Firefox-Matrix | Tastatur, sichtbarer Fokus, Kontraste und keine blockierenden Darstellungsfehler | OFFEN |
| Mobile Viewports ab 320 px sowie Desktop | Kompaktansicht, initialer Viewport, Touch-Größen, Scrollen und Fokus ohne Clipping | RETEST OFFEN |

### Manueller Standardablauf

1. Ausschließlich mit Tab, Shift+Tab, Pfeiltasten, Enter/Leertaste und Escape starten. Modus, Format, Schwierigkeit und „Rätsel starten“ müssen erreichbar und verständlich benannt sein.
2. In das Raster wechseln. Der Scrollcontainer und genau eine Zelle sind Tab-Stationen. Pfeiltasten bewegen den Fokus; Enter/Leertaste zyklisiert nur eigene Felder. Vorgaben verändern sich nicht.
3. Einen Hinweis auslösen. Ziel, Symbol und Erklärung müssen einmal verständlich angekündigt werden, ohne das Feld automatisch zu verändern.
4. Einen Konflikt erzeugen. Nach zwei Sekunden müssen Feldbeschreibung und Live-Meldung denselben Sachverhalt nennen.
5. Undo ausführen. Reset zuerst abbrechen und mit Escape schließen: Der Spielstand bleibt unverändert und der Fokus kehrt zum Reset-Button zurück. Erst die Bestätigung setzt zurück.
6. Das Tagesrätsel öffnen. Format- und Schwierigkeitsauswahl sind ausgeblendet; Berliner Datum, Format und Abschlussstatus werden verständlich ausgegeben.
7. Das Theme wechseln und die Seite neu laden. Zugänglicher Name, sichtbarer Zustand und gespeicherte Präferenz müssen übereinstimmen.
8. Ein 14×14-Raster auf schmalem Viewport prüfen. Horizontaler Scrollbereich, Fokus-Rahmen und Abschlussrahmen dürfen nicht abgeschnitten werden.
9. `prefers-reduced-motion: reduce` aktivieren und einen Abschluss auslösen. Keine Bewegung; Zeit, Züge und Hinweise bleiben lesbar.
10. Den freien und den Daily-Spielstand nach einem Reload fortsetzen. Feld, Historie, Zähler, Timer und Daily-Marker müssen mit den Ansagen übereinstimmen.
11. Die kompakte Mobile-Ansicht bei 320 px und auf dem verwendeten Android-Gerät erneut prüfen: Format und Schwierigkeit stehen ohne Überlappung nebeneinander, die Hilfe ist zunächst eingeklappt und ein relevanter Teil des Spielfelds rückt in den initialen Viewport.

## Bekannte Beobachtungen und Retests

Die minimale Zellgröße von 36 px überschreitet die WCAG-Mindestgröße, liegt auf kleinen Viewports aber unter der optionalen 44-px-Empfehlung. Eine Änderung des seit T-7 festgelegten Zellgrößen-Clamps ist nicht Teil dieser automatisierten Korrekturen. Die reale Touch-Nutzbarkeit muss im offenen Gerätetest beurteilt werden.

Der gemeldete Befund eines zu hohen initialen Menüs wurde durch gruppierte Auswahlfelder, geringere mobile Abstände und die standardmäßig eingeklappte Spielhilfe adressiert. Ohne mobilen Browser in der Sandbox ist die visuelle Verbesserung noch nicht verifiziert; der Geräteretest bleibt ausdrücklich offen.

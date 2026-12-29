# Spezifikation: Puzzle Games – Binairo (Version 1)

Status: Abgenommen

## 1. Überblick und Ziele

Das Projekt Puzzle Games soll langfristig verschiedene Rätselspiele als statische Website auf GitHub Pages anbieten. Die erste Version implementiert Binairo ohne Backend.

Ziele der ersten Version:

- Binairo vollständig und ohne Raten im Browser spielbar machen.
- Eindeutige und logisch lösbare Rätsel in mehreren Formaten und Schwierigkeitsgraden bereitstellen.
- Ein Freies Spiel und ein für alle gleiches Tagesrätsel anbieten.
- Eine minimalistische, responsive und mit Tastatur sowie Screenreader bedienbare Oberfläche bereitstellen.
- Die Grundlage für spätere weitere Puzzle Games und optionale Erweiterungen schaffen.

Zielgruppe sind Personen, die Binairo direkt im Browser ohne Registrierung spielen möchten. Weitere Zielgruppenkriterien wurden nicht festgelegt.

## 2. Umfang

### 2.1 In Scope

- Binairo mit den zwei vereinbarten Grundregeln.
- Quadratische und rechteckige Felder mit geraden Zeilen- und Spaltenzahlen von 6 bis 14.
- Freies Spiel und Tagesrätsel.
- Drei Schwierigkeitsgrade.
- Ein vorab erzeugter und validierter Katalog mit 750 Rätseln als statische JSON-Daten.
- Lokale Speicherung von Einstellungen und Spielfortschritt mit IndexedDB.
- Build, automatisierte Tests und Deployment über GitHub Actions auf GitHub Pages.

### 2.2 Explizit nicht in Scope

- Backend, Benutzerkonten, Cloud-Speicherung und Synchronisation zwischen Geräten.
- Ein Levelmodus.
- Zusätzliche Binairo-Regeln oder Varianten, insbesondere Einzigartigkeit von Zeilen/Spalten sowie Gleichheits- oder Ungleichheitsbedingungen zwischen Feldern.
- Die Implementierung weiterer Puzzle Games; diese sind nur das langfristige Projektziel.
- Rätselerzeugung zur Laufzeit im Browser. Eine Hybrid-Variante mit geprüftem Katalog für Tagesrätsel und Browser-Generierung für das Freie Spiel ist als spätere mögliche Erweiterung vorgemerkt.
- Offline-Nutzung, Service Worker und installierbare PWA.
- Tracking, Analytics und externe Laufzeitdienste.
- Eine eigene Domain.

## 3. Funktionale Anforderungen

### FR-1: Feldformate

Die Anwendung muss alle Kombinationen aus Zeilen- und Spaltenzahlen anbieten, bei denen beide Werte aus `{6, 8, 10, 12, 14}` stammen. Das ergibt 25 quadratische und rechteckige Formate. Die Schreibweise `6×8` bedeutet 6 Zeilen und 8 Spalten.

### FR-2: Spielregeln

1. Jede vollständig gefüllte Zeile und jede vollständig gefüllte Spalte muss gleich viele 🐛- wie 🦋-Symbole enthalten.
2. Horizontal und vertikal dürfen niemals mehr als zwei gleiche Symbole direkt aufeinanderfolgen.
3. Zeilen und Spalten dürfen sich wiederholen; es gibt keine zusätzliche Einzigartigkeitsregel.

### FR-3: Symbole und Eingabe

- Die beiden Zustände werden durch 🐛 und 🦋 dargestellt.
- Maus- und Touch-Eingaben durchlaufen pro eigenem Feld den Zyklus `leer → 🐛 → 🦋 → leer`.
- Bereits vorgegebene Felder sind gesperrt und von eigenen Einträgen optisch unterscheidbar.

### FR-4: Rätselqualität

Jedes Katalogrätsel muss folgende Bedingungen erfüllen:

- Es besitzt genau eine Lösung.
- Es ist von seinem Ausgangszustand aus mit den festgelegten Lösungstechniken ohne Raten lösbar.
- Auf dem richtigen Lösungsweg muss zu jedem Zeitpunkt mindestens ein logisch erzwungener nächster Schritt ableitbar sein.
- Die Garantie gilt nicht für beliebige Spielstände, die durch eigene fehlerhafte Eingaben entstehen.

Die Eindeutigkeit wird mit einem vollständigen Solver geprüft. Die logische Lösbarkeit wird zusätzlich mit einem Solver für Basis- und fortgeschrittene Techniken validiert.

### FR-5: Katalog und Schwierigkeit

- Der Startkatalog enthält 750 geprüfte Rätsel: 25 Feldformate × 3 Schwierigkeitsgrade × 10 Rätsel.
- Die Schwierigkeitsgrade heißen `leicht`, `mittel` und `schwer`.
- Die Rätsel werden vor dem Deployment erzeugt und validiert und anschließend als statische JSON-Daten ausgeliefert.

### FR-6: Freies Spiel

Spielerinnen und Spieler können im Freien Spiel jedes der 25 Feldformate und jeden der drei Schwierigkeitsgrade auswählen und ein passendes Katalogrätsel starten. Die Auswahl unter den zehn Rätseln einer Kombination ist durch D-2 im [Implementierungsplan](plan.md) verbindlich festgelegt.

### FR-7: Tagesrätsel

- Das Tagesrätsel ist zur gleichen Zeit für alle Spielerinnen und Spieler gleich.
- Es wechselt um Mitternacht in der Zeitzone `Europe/Berlin`.
- Feldformat, Schwierigkeit und Katalogeintrag wechseln täglich und werden deterministisch aus dem Datum in `Europe/Berlin` abgeleitet.
- Die Abbildungs- und Versionierungsregel ist durch D-4 im [Implementierungsplan](plan.md) verbindlich festgelegt.
- Die Oberfläche bietet einen eigenen Modus ohne Format-/Schwierigkeitsauswahl und zeigt Berliner Datum sowie den Abschlussstatus des Tages.

### FR-8: Konflikte

- Eigene Eingaben werden auch dann übernommen, wenn sie einen Regelkonflikt erzeugen; sie werden nicht verhindert.
- Adjazenz- und Anzahl-Konflikte werden sichtbar markiert.
- Die Prüfung und Markierung erfolgt jeweils zwei Sekunden nach der letzten Eingabe. Weitere Eingaben innerhalb dieses Zeitraums verschieben die Prüfung.
- Der fachliche Auslösezeitpunkt für Anzahl-Konflikte ist durch D-1 im [Implementierungsplan](plan.md) verbindlich festgelegt.

### FR-9: Zurücknehmen und Neustart

- Spielerinnen und Spieler können die letzte Eingabegruppe nach D-6 zurücknehmen.
- Sie können das aktuelle Rätsel auf seinen Ausgangszustand zurücksetzen.
- Das Zurücksetzen erfordert eine vorherige ausdrückliche Bestätigung; ein Abbruch lässt den Spielstand unverändert.
- Der Umgang mit Historie, Hinweise-Zähler und Timer ist durch D-6 im [Implementierungsplan](plan.md) verbindlich festgelegt.

### FR-10: Hinweise

- Es gibt unbegrenzt viele Hinweise.
- Die Anzahl verwendeter Hinweise wird pro Rätsel mitgezählt.
- Ein Hinweis zeigt einen logisch erzwungenen nächsten Zug, ohne die restliche Lösung zu verraten.
- Die Darstellung des Hinweises ist durch D-5 im [Implementierungsplan](plan.md) verbindlich festgelegt.

### FR-11: Timer und Zugzähler

Während des Spiels werden die benötigte Zeit und die Zugzahl nach D-6 angezeigt. Beim Abschluss werden außerdem die verwendete Hinweise-Anzahl ausgewertet. Details zu Pausieren und Persistieren des Timers sind durch D-6 im [Implementierungsplan](plan.md) verbindlich festgelegt.

### FR-12: Lokaler Fortschritt

Einstellungen und begonnene Rätsel werden lokal mit IndexedDB gespeichert und können auf demselben Gerät fortgesetzt werden. Schema und Speicherumfang sind durch D-6 im [Implementierungsplan](plan.md) verbindlich festgelegt.
- Gespeicherte Fortschritte werden vor der Wiederaufnahme versioniert und gegen Puzzle-ID, Vorgaben, Historie, Zähler und Abschlussstatus validiert. Beschädigte oder unbekannte Daten werden nicht stillschweigend übernommen.

### FR-13: Lösungsabschluss

Sobald das Feld vollständig und regelkonform gefüllt ist, zeigt die Anwendung:

- eine kleine Feieranimation,
- die benötigte Zeit,
- die Zugzahl nach D-6,
- die Zahl verwendeter Hinweise.

Die konkrete Animation ist durch D-7 im [Implementierungsplan](plan.md) verbindlich festgelegt.

### FR-14: Darstellung und Sprache

- Die Oberfläche ist auf Deutsch und minimalistisch gestaltet.
- Sie folgt zunächst dem System-Farbschema und bietet einen manuellen Wechsel zwischen hell und dunkel.
- Die Darstellung ist für Smartphone und Desktop responsive.

## 4. Technisches Design

### 4.1 Architektur

Die Anwendung wird als statische TypeScript-Anwendung mit Vite und ohne UI-Framework umgesetzt. Fachliche Trennung ist für folgende Bereiche vorgesehen:

- Oberfläche und Darstellung des Spielfelds.
- Spielzustand, Eingaben, Historie und Abschlussprüfung.
- Regelprüfung und Konfliktmeldung.
- Katalog laden und Rätsel auswählen.
- Deterministische Auswahl des Tagesrätsels.
- Hinweise und Bewertungslogik.
- IndexedDB sowie Einstellungen und Farbschema.
- Build-Zeit-Werkzeuge für Generator und Solver.

Die konkrete Modul- und Dateistruktur ist im [Implementierungsplan](plan.md) festgelegt.

### 4.2 Generator und Solver

Generator und Solver laufen in Version 1 vor dem Deployment, nicht im Browser des Spielers. Ein vollständiger Solver prüft die Eindeutigkeit. Ein zweiter Solver mit Basis- und fortgeschrittenen Techniken prüft die logische Lösbarkeit und unterstützt die Schwierigkeitsbewertung. Nur Rätsel, die alle Prüfungen bestehen, werden in den Katalog übernommen.

### 4.3 Schnittstellen und Daten

- Die Website liest den Rätselkatalog aus statischen JSON-Dateien.
- Es gibt keine Backend-API.
- IndexedDB hält Einstellungen und lokale Spielfortschritte.
- Puzzle-Metadaten enthalten mindestens ID, Zeilenzahl, Spaltenzahl, Schwierigkeit und Anfangsbelegung. Der Umgang mit Lösungs- oder Hinweisdaten ist durch D-8 im [Implementierungsplan](plan.md) verbindlich festgelegt.
- Die konkrete JSON- und IndexedDB-Struktur ist im [Implementierungsplan](plan.md) sowie durch D-6 und D-8 festgelegt.

### 4.4 Deployment

Ein Push auf `main` löst GitHub Actions aus. Die Pipeline führt die vorgesehenen Checks und Tests sowie den Build aus und veröffentlicht das Ergebnis auf GitHub Pages unter [elvith-de.github.io/puzzle-games](https://elvith-de.github.io/puzzle-games/).

## 5. Abhängigkeiten und Constraints

- TypeScript und Vite ohne UI-Framework.
- Vitest für automatisierte Logik-, Solver- und Generator-Tests.
- Playwright für Browser-End-to-End-Tests zentraler Abläufe.
- GitHub Actions und GitHub Pages.
- Statische Auslieferung ohne Backend.
- Keine externen Laufzeitdienste, kein Tracking und keine Analytics.
- Aktuelle Versionen von Chrome, Edge, Firefox und Safari einschließlich aktueller mobiler Browser.

## 6. Nichtfunktionale Anforderungen

### NFR-1: Responsive Nutzung

Die zentrale Spielfläche und alle Bedienelemente müssen auf Smartphone- und Desktop-Bildschirmen bedienbar sein.

### NFR-2: Barrierearme Bedienung

Das Spielfeld muss vollständig per Tastatur bedienbar sein. Feldzustände, eigene Einträge, Vorgaben, Hinweise und Konflikte müssen für Screenreader verständlich ausgegeben werden. Informationen dürfen nicht ausschließlich über Farbe oder die Emoji-Darstellung vermittelt werden.

### NFR-3: Datenschutz

Spieldaten und Einstellungen bleiben lokal im Browser. Die erste Version verwendet keine externen Laufzeitdienste und kein Tracking.

### NFR-4: Browser-Kompatibilität

Die Anwendung unterstützt die aktuellen Versionen von Chrome, Edge, Firefox und Safari sowie aktuelle mobile Browser. Ältere Browser sind nicht verbindlicher Bestandteil der ersten Version.

### NFR-5: Testbarkeit

Spielregeln, Eindeutigkeitsprüfung, logische Lösbarkeit, Katalogvalidierung und Tagesauswahl werden automatisiert getestet. Zentrale Browser-Abläufe werden mit Playwright abgedeckt.

### NFR-6: Erweiterbarkeit

Die langfristige Erweiterbarkeit um weitere Puzzle Games ist Projektziel. Konkrete Modulgrenzen sind im [Implementierungsplan](plan.md) festgelegt, ohne weitere Spiele in Version 1 vorzuziehen.

## 7. Konkretisierung der ursprünglichen offenen Fragen

Alle ursprünglich offenen Punkte sind mit der Freigabe des [Implementierungsplans](plan.md) verbindlich entschieden. Die OQ-IDs bleiben als Verweis erhalten.

### OQ-1: Auslöser für Anzahl-Konflikte

D-1 legt fest, dass ein Anzahl-Konflikt angezeigt wird, sobald ein Ausgleich unmöglich ist. Die Verzögerung nach der letzten Eingabe bleibt durch FR-8 geregelt.

### OQ-2: Auswahl im Freien Spiel

D-2 legt eine zufällige Auswahl unter den zehn passenden Rätseln ohne direkte Wiederholung des zuletzt gespielten Rätsels fest.

### OQ-3: Lösungstechniken und Schwierigkeit

D-3 definiert die Technikklassen und Schwierigkeitsrichtungen. T-4 kalibriert die messbaren Schwellen und dokumentiert sie in `docs/decisions.md`.

### OQ-4: Tagesrätsel-Abbildung

D-4 legt Epoch, Berliner Kalenderdatum, Format- und Schwierigkeitsindizes, die FNV-1a-Auswahl sowie Versionierung und Migration verbindlich fest.

### OQ-5: Hinweisdarstellung

D-5 legt die Markierung von Zielfeld und Symbol sowie eine deutsche Erklärung ohne automatische Eingabe fest.

### OQ-6: IndexedDB-Umfang

D-6 legt Schema-Version, Object Stores, Speicherumfang, Historie und Timerverhalten verbindlich fest.

### OQ-7: Feieranimation

D-7 legt eine kurze CSS-Animation und eine vollständige Alternative bei reduzierter Bewegung fest.

### OQ-8: Lösungs- und Hinweisdaten

D-8 schließt vollständige Lösungen aus den öffentlichen JSON-Daten aus und legt die Verwendung des logischen Solvers zur Laufzeit für Hinweise fest.

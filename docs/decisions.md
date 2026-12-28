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

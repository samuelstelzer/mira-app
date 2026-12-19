# ADR 0007 · Reine Berechnungen mit nachvollziehbarer Herkunft

**Beschlossen am 19.12.2026 · Zielarchitektur.** Gilt ab LA1 für den lesenden Bogen. Q77 beschreibt die spätere Validierung im [Backend](0004-backend.md).

## Kontext

Ein geänderter Attributwert kann Trefferpunkte, Rettungswürfe und Angriffe zugleich verändern. Alle Ansichten sollen denselben Wert und dieselbe Erklärung zeigen. Bei einer Vorschau soll kein zusätzlicher Serverabruf nötig sein.

## Entscheidung

Der BFF liefert Eingaben und benötigte Definitionen. Die Anwendungsschicht im Frontend stößt eine [gemeinsame Berechnung](../../specs/mechanics/mechanics.md) an. Die Mechanics bestimmen die Reihenfolge und verwenden Zwischenergebnisse im Durchlauf erneut. Geänderte Berechnungsgrundlagen der Figur lösen eine vollständige Berechnung aus. Eine lokale Gradwahl verwendet die Vorschauoperation gemäß PS3. Q80–Q83 schließen eine generische Auflösung von Abhängigkeiten zur Laufzeit aus.

- **DG1** `character-mechanics` verantwortet Stufen, Erwerbe und die Gesamtberechnung. Es darf die öffentliche Schnittstelle von `creature-mechanics` für gemeinsame Regeln wie Attributmodifikatoren und Rettungswürfe verwenden.
- **DG3** `creature-mechanics` bleibt unabhängig von `character-mechanics`. Beide Pakete sind frei von Vue, HTTP, TypeBox und Datenbankzugriffen.
- **DG9** ARK8 gilt für beide Pakete. Die Vue-Komponenten verwenden aufbereitete Darstellungsdaten. Die [Importmatrix](../../specs/character-sheet/frontend.md) regelt auch Typimporte.

## Review-AR3.6 · Reinheit des Regelkerns

Für den Produktivcode beider Mechanics-Pakete gilt DG3 auch transitiv und für Typimporte. Die Pakete werden ohne Browser- und Node-Globals typgeprüft. Sie verwenden weder Netzwerk, Dateisystem oder Speicheradapter noch implizite Zeitquellen oder Zufallszahlen. Benötigt eine Regel später etwa einen Würfelwurf, erhält sie dessen Ergebnis als Eingabe.

Globale Funktionen lassen sich ohne Import aufrufen. Deshalb prüfen wir direkte Umgebungszugriffe gesondert. [Verhaltensprüfungen zu FM1–FM3](../../specs/mechanics/testing.md) sichern deterministische Ergebnisse und unveränderte Eingaben ab.

## Folgen

Die Berechnung erhält schmale, unveränderliche Eingaben. Sie liefert Werte, Rechenschritte und Quellen gemeinsam. [Effektgruppen](../../specs/mechanics/effects.md) unterscheiden wirksame, inaktive und situative Beiträge. Die Anwendung kann damit die Gehbewegung von 35 Fuß in 30 Fuß Basis und 5 Fuß aus den Stiefeln aufschlüsseln. Übersetzung und Formatierung verbleiben beim Frontend.

Die zusätzliche Zuordnung von Daten zu Fachtypen schützt den Kern vor Änderungen am Transport- oder Speicherformat. Die [Regelprüfungen](../../specs/mechanics/testing.md) brauchen weder Vue noch eine Datenbank. Inkrementelle Berechnung, Memoisierung und weitere Pakete setzen einen konkreten Bedarf voraus.

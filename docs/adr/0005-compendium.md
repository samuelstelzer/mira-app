# ADR 0005 · Deklaratives Kompendium und versionierte Pakete

**Beschlossen am 19.12.2026 · Zielarchitektur.** Gilt ab [LA-K](../../specs/compendium/README.md). Q76 und Q128 ersetzen das separate Rules-Projekt mit OKF als Quellformat aus RU1.

## Kontext

Für die Anzeige eines Regeltexts und für eine Berechnung braucht Mira unterschiedliche Daten. Eine redaktionelle Korrektur muss möglich sein, ohne dass sich die Werte einer bereits gespeicherten Figur beim nächsten Abruf unbemerkt ändern.

## Q120 · CP01 – Eigenständige D&D-Wissensbasis

| ID | Bereich | Verantwortung |
|---|---|---|
| CG1 | Kompendium | Allgemeines Regelwissen, strukturierte Einträge, Quellen und Schemas pflegen und versionierte Regelpakete erzeugen. |
| CG2 | Mechanics-Pakete | Unterstützte Regeln auswerten und fachliche Ergebnisse einschließlich der Beiträge berechnen. |
| CG3 | Backend | Benötigte Definitionen auflösen, mit Charakterdaten zusammenführen und die Persistenz kapseln. |
| CG4 | Frontend-Anwendung | Reaktiven Datenfluss koordinieren und Berechnungsergebnisse für die Ansichten aufbereiten. |
| CG5 | UI | Informationen darstellen und Benutzerinteraktionen verarbeiten. |

- **CG6** Das Kompendium ist ein eigenständiges fachliches Teilprojekt im App-Monorepo gemäß Q76.
- **CG7** Es darf redaktionelle Inhalte enthalten, für die Mira noch keine ausführbare Mechanik anbietet. Ein enthaltener Eintrag allein belegt keine Unterstützung seiner Berechnung.
- **CG8** Das Kompendium bleibt unabhängig von Vue, Fastify, Drizzle und den Mechanics-Paketen.
- **CG9** Seine Inhalte sind unabhängig von der Darstellung in Mira nutzbar.
- **CG10** Individuelle Charaktere und laufende Spielstände bleiben außerhalb des Kompendiums.
- **CG11** Der fachliche Fokus liegt auf D&D mit den Editionen 2014 und 2024 gemäß Q19.
- **CG12** Eine generische Unterstützung weiterer Regelsysteme ist zurückgestellt.
- **CG13** Eindeutige Schnittstellen und unabhängige Prüfungen sollen die spätere Auslagerung aus dem Monorepo ermöglichen.

LA-K verbindet gemäß Q135 die beiden Kompendiumspakete, den PostgreSQL-Import und die Auflösung über den Backend-Port vor LA1. Für den ersten Import gilt [CP14a](../../specs/compendium/README.md). Der Vergleich mit früheren Freigaben folgt in CP14c.

## Q121 · CP02 – Deklarative Eigenschaften und ausführbare Mechaniken

- **SG13** Das Kompendium beschreibt fachliche Eigenschaften und Wirkungen als strukturierte Daten.
- **SG14** Die zuständigen Mechanics-Pakete implementieren wiederverwendbare Berechnungen in TypeScript.
- **SG15** Editionsunterschiede werden, soweit fachlich möglich, als unterschiedliche Parameter derselben Mechanik ausgedrückt.
- **SG16** Beschreibungen und die Schreibweise von IDs dienen nicht als Eingabe für die Ableitung einer Regel.
- **SG17** Die ausgelieferten Definitionen enthalten weder ausführbare Skripte noch frei formulierte Regelausdrücke.
- **SG18** Neue Kombinationen unterstützter Mechaniken lassen sich durch neue Daten ausdrücken.
- **SG19** Eine neue Wirkungsweise erfordert eine gezielte Erweiterung des Regelkerns samt Tests.
- **SG20** Die redaktionelle Abdeckung und die mechanische Unterstützung können unabhängig voneinander wachsen.

In den Prüffällen MC1 und MC2 aus Q41 gibt die jeweilige Klassendefinition den Anteil und die Rundung für die gemeinsame Zauberwirkerstufe vor. Der Regelkern berechnet die Beiträge, addiert sie und wertet die über GR11 gewählte Tabelle gemäß Q191 aus. Für SK1–SK5 liefert die Zauberdefinition die Skalierungsdaten. Die Vorschau berechnet daraus die Würfelformel für den gewählten Grad. Die Beispiele legen keine Feldnamen im Paketformat fest.

## Quellen und Prüfung

Git enthält [JSON-Einträge und optionale Markdown-Texte](../../specs/compendium/sources.md). Nur der Builder erzeugt aus dem Quellpfad die stabile ID. Jede Editionsvariante ist ein eigener Eintrag. Der Inhalt einschließlich Übersetzungen hat einen eigenen Hash. Das Manifest legt die Paketversion je Sammlung fest. Eine geänderte Veröffentlichung erfordert eine neue Version. Eine Installation ändert keine Auswahl.

[Q134.1–Q134.4 und Q138](../../specs/compendium/schema.md) trennen zwei Pakete. TypeBox liefert Strukturprüfung, Datentypen und die Deklaration typisierter Verweise. Builder und Backend-Adapter verwenden dafür dieselbe öffentliche Schnittstelle. Der Builder liest Dateien und erzeugt das Artefakt. Das Backend importiert nur dessen Daten. Die Verfügbarkeit eines Ziels im aktiven Kontext kann erst die Auflösung sicherstellen.

## Folgen

[Import und Regelkontext](0006-persistence.md) halten mehrere Paketstände gleichzeitig verfügbar. Das Kompendium bleibt unabhängig von der Speicherung. Die gesonderten Fachtypen der Mechanics erfordern eine explizite Zuordnung im Adapter. CT06 prüft dabei Wert und Herkunft, CT16 die Paketzuordnung und CT19 die Importregeln einschließlich Typimporten.

Die synthetischen Quellen wachsen mit dem Bedarf. Die Aufbewahrung veröffentlichter Stände, die Bedienung von Wechseln und die Übernahme weiterer Inhalte bleiben gesonderte Entscheidungen.

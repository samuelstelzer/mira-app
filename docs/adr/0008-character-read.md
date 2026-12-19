# ADR 0008 · Gemeinsamer Charakterabruf und Anzeige

**Beschlossen am 19.12.2026 · Zielarchitektur.** Gilt ab LA1. Ergänzt G06-D und E12. W03 beschreibt den früheren Prototyp.

## Kontext

Von einer berechneten Zahl führt der Weg zu ihren Quellen und wieder zurück. Die acht Ansichten müssen bei einem solchen Wechsel auf denselben Zustand zugreifen. Ein Abruf je Ansicht könnte unterschiedliche Datenstände mischen.

## Entscheidung

- **Q64–Q65** Ein [Lesevertrag](../../specs/character-sheet/api.md) liefert die strukturierten Eingaben und jede benötigte Definition einmal. Der manuelle Fetch-Client prüft die Pflichtdaten. Der Adapter überführt die Antwort in die fachlichen Eingaben und ergänzt reine Anzeigedaten.
- **Q215–Q217** [Medien](../../specs/media/README.md) haben optionale stabile IDs. F01 verwendet die lokalen synthetischen Bilder über einen Frontend-Adapter. Erst MED3 führt Metadaten, Zugriffskontrolle pro Bild und den separaten HTTP-Endpunkt ein. Ein S3-kompatibler Speicher bleibt eine spätere Option.
- **Q99–Q104** Nur die frameworkunabhängige Anwendungsschicht ruft die Charakterberechnung auf. Mapper der beteiligten Features erhalten die benötigten Ausschnitte. Synchrone und asynchrone Vue-Komponenten erhalten keine Mechanics-Importe. FT11 erlaubt für F01 zusätzlich `character-sheet → notes`.
- **Q111–Q113** `index.ts` veröffentlicht frameworkfreie Schnittstellen. `ui.ts` veröffentlicht Komponenten und den Injection-Key. Der Port bleibt auch transitiv frei von Vue-Typen. Nur asynchrone Komponenten greifen über fachliche Composables auf den Datenfluss zu. Die [Matrizen IM, FP, DI und IG](../../specs/character-sheet/frontend.md) bestimmen die erlaubten Wege.
- **Q114** Pinia Colada hält die Serverdaten. Ein Composable koordiniert den geöffneten Bogen. Router und lokaler UI-Zustand halten Ansicht, Detailziel und Verlauf getrennt. Navigation und Sprachwechsel erfordern keine erneute Charakterberechnung.
- **Q56a, Q69, Q218–Q219** [Notizverweise](../../specs/notes/README.md) verwenden Zieltyp und stabile ID. Eigene Beschriftungen überstehen Namensänderungen. Bei gelöschten Zielen bleibt der Ersatztext lesbar. Für spätere private Daten gilt AT5 auch bei Rückverweisen.

## Review-AR3 · Grenzen der Darstellung

| ID | Entscheidung | Begründung |
|---|---|---|
| Review-AR3.1 | Absolute Isolation gilt für alle Abhängigkeitspfade einschließlich Typen. Bei kontrolliertem Zugriff muss jeder Weg zur Operation über die freigegebenen Rollen führen. | Die asynchrone Ansicht darf die Berechnung über Composable und Anwendungsschicht anstoßen. Ein Hilfsmodul darf diese Rollen nicht umgehen. |
| Review-AR3.2 | ViewModels haben eigene, unabhängig änderbare Verträge. Strukturelle Gleichheit mit Fachergebnissen ist zulässig. | Eine Ansicht darf ein Regelergebnis beschriften, formatieren und anzeigen. Über seine Gültigkeit oder Höhe entscheiden die Mechanics. |
| Review-AR3.3 | Reine UI-Composables und fachliche Composables erhalten getrennte Rollen. Synchrone Komponenten bleiben auch über UI-Helfer vom fachlichen Datenfluss getrennt. | Eine Darstellung muss mit Props und Ereignissen isoliert verwendbar sein. |
| Review-AR3.4 | Öffentliche Einstiegspunkte entstehen bei Bedarf und exportieren nur explizit benannte Schnittstellen ihrer Rolle. | Eine Freigabe für einen Mapper darf keine internen Queries oder Stores zugänglich machen. |
| Review-AR3.5 | Mapper hängen nur von ihrem schmalen Eingabevertrag ab. Weitere Felder am übergebenen Objekt sind zulässig. | Der Aufrufer kann passende Daten ohne zusätzliche Kopie übergeben. Der Mapper muss mit dem minimalen Ausschnitt auskommen. |
| Review-AR3.7 | Die gemeinsame Berechnung und die getrennte Vorschau sind beobachtbares Verhalten gemäß Q114 und PS3. | Importregeln allein erkennen weder doppelte Aufrufe noch nachgebaute Spiellogik. |

[Review-AR3.6](0007-mechanics.md#review-ar36--reinheit-des-regelkerns) regelt die Reinheit beider Mechanics-Pakete. [CT15, CT18 und CT19](../../specs/character-sheet/testing.md) trennen Verhaltensprüfungen und Importprüfungen.

## Folgen

Der erste Abruf umfasst auch bei einer direkten Detail-URL alle bereits unterstützten Bereiche. Die konkrete Route folgt aus dem OpenAPI-Vertrag des neuen Backends. Vor einer Aufteilung müssen Antwortgröße und Ladezeit gemessen werden. Der Server bleibt für Datenintegrität und Zugriff verantwortlich. Das gemeinsame Ergebnis vermeidet doppelte Berechnung und eine zweite vollständige Charakterkopie im UI-Store.

CT15 und CT17–CT19 prüfen Navigation, Vertrag und tatsächliche Importpfade. CT23 lässt die mobile Belegung offen.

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

## Folgen

Der erste Abruf umfasst auch bei einer direkten Detail-URL alle bereits unterstützten Bereiche. Die konkrete Route folgt aus dem OpenAPI-Vertrag des neuen Backends. Vor einer Aufteilung müssen Antwortgröße und Ladezeit gemessen werden. Der Server bleibt für Datenintegrität und Zugriff verantwortlich. Das gemeinsame Ergebnis vermeidet doppelte Berechnung und eine zweite vollständige Charakterkopie im UI-Store.

CT15 und CT17–CT19 prüfen Navigation, Vertrag und tatsächliche Importpfade. CT23 lässt die mobile Belegung offen.

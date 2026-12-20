# SP12 · Prüfplan und Abnahme

[Stories und Lieferabschnitte](README.md) · [Referenzfigur](character-basics.md) · [W03-Referenz](../2026-12-14_W03_character-play-view.md)

## Prüfplan

Die gemeinsame Tabelle ordnet jede Prüfung einer Story und einer öffentlichen Schnittstelle zu. CT16 und CT19 begleiten mehrere Lieferabschnitte. Sie beginnen in LA-K mit den benötigten Paketgrenzen, Migrationen, Referenzen und der Auswahl im Regelkontext. Die restlichen Nachweise kommen mit der jeweiligen Funktion hinzu. Die späteren Ausbaustufen CP14b/c, GM3, MED3 und F05/F09 sind erst mit ihrer jeweiligen Einführung fällig.

| ID | Ergänzende Prüffälle | Gegenstand |
|---|---|---|
| PV1 | [Kompendium](../domains/compendium.md) | Quellen, Schema, Builder und Freigabe |
| PV2 | [Persistenz](../domains/persistence.md) | Regelkontext, Charakterdokument, Erwerbe, Inventar und Notizen |
| PV3 | [Regeln](../domains/mechanics.md) | Progression, Beiträge, Grundwerte, Kapazitäten und Kosten |
| PV4 | [Charakterbogen](#navigation-profil-und-medien) | Darstellung, HTTP, Navigation und Verweise |

CT01–CT23 bezeichnen gemeinsame Prüfungen für F01 und seine Grundlagen. Die Statuswerte beziehen sich auf die Prüfentscheidung. Sie belegen keinen erfolgreichen Lauf. `confirmed` steht für vereinbarte Prüfgrenzen, `proposed` für ergänzende Vorschläge und `open` für eine ausstehende Entscheidung. Die Projektregeln aus [SRC-TESTS](../../instructions/testing.md) und [QA](../../instructions/quality.md) gelten zusätzlich.

## Q107 · Gestaffelte Testmatrix

Die Darstellungsmatrix umfasst TM1 (320 und 1280 px), TM2 (Deutsch und Englisch) und TM3 (helles und dunkles Theme). Für NAV1–NAV8 ergeben sich acht Kombinationen je Ansicht und damit 64 reguläre Storybook-Fälle. Für die berechnete Übersicht bleibt die Darstellungsprüfung aus W03/T07 mit allen acht Kombinationen in App und Storybook erhalten.

| ID | Testebene | Abnahme |
|---|---|---|
| TS1 | Mechanics | Fachliche Berechnungen, relevante Varianten und Herkunft der Ergebnisse isoliert prüfen. |
| TS2 | Anwendungsschicht | Verarbeitung der Eingabedaten bis zu den ViewModels ohne Vue, Browser oder Server prüfen. |
| TS3 | Backend-Integration | Isoliertes PostgreSQL, Berechtigungen, Migrationen, Seed und Datenabruf prüfen. |
| TS4 | API-Vertrag | OpenAPI, DTOs und Übersetzung durch den Adapter prüfen. |
| TS5 | Architektur | Importgrenzen und öffentliche Einstiegspunkte mit erlaubten und verbotenen Beispielen prüfen. |
| TS6 | Storybook | Alle acht Ansichten in der vollständigen Matrix und gezielte Sonderzustände prüfen. |
| TS7 | Playwright in der App | Alle acht Ansichten, Navigation und Datenfluss von PostgreSQL bis zur Darstellung mit gezielten Kombinationen prüfen. |
| TS8 | Referenzfälle | Ab LA1 sichtbare W03-Werte und Fehlerverhalten am neuen Leseweg prüfen. Für Q105 getrennte Testdatenstände verwenden. |

Für TS7 und TS8 die Referenzfigur aus Q106 und drei unabhängige Seed-Varianten gemäß RG5 prüfen.

| ID | Geänderte Eingabe | Erwartung im Browser |
|---|---|---|
| E1 | Stiefel der Mondwacht abgelegt | Gehbewegung 30 statt 35 Fuß |
| E2 | TP-Wurf auf Stufe 5 von 4 auf 5 erhöht | 43 statt 42 maximale TP |
| E3 | Geschicklichkeitsbasis von 13 auf 15 erhöht | GES 18, Initiative +4 und RK 17 |

## Fachliche und technische Nachweise

| ID | Story | Status | Öffentliche Testgrenze | Erwartetes Verhalten | Geplanter Nachweis | Quelle |
|---|---|---|---|---|---|---|
| CT01 | F01-US01 | confirmed | Mechanics mit MA1–MA6 und ML1–ML5 | Stufe 5, sämtliche Attributwerte und Modifikatoren sowie W1–W4 entsprechen der Referenz. | Isolierte Berechnung mit echten Regeln und synthetischen Definitionen | Q105–Q106 |
| CT02 | F01-US01, F01-US02 | confirmed | Öffentliche Stufenberechnung | Stufe 1 verwendet das Maximum. Danach zählt jeder Wurf genau einmal. SH1–SH5 gelten auch beim Klassenwechsel. Ü1–Ü5 an den Intervallgrenzen prüfen. | Tabellentests der Mechanics | Q07, Q15–Q17 |
| CT03 | F01-US01, F01-US06 | confirmed | Attributberechnung und abhängige Ergebnisse | Boni, höchster Mindestwert und Obergrenze greifen in dieser Reihenfolge. Das Amulett ändert KON, maximale TP und Rettungswurf gemeinsam. | Mechanics mit unabhängigen Fällen und vollständigem Durchlauf | Q50–Q52, Q82 |
| CT04 | F01-US03 | confirmed | Rettungswurf, Fertigkeit und passive Wahrnehmung | GES-Rettungswurf +6, KON +2. Heimlichkeit ergibt +3, +4, +6 oder +9. Passive Wahrnehmung verwendet den Gesamtbonus. | Echte Berechnungen, Matrix aller Zuordnungen und Übungsgrade | Q08–Q11 |
| CT05 | F01-US03 | confirmed | Fertigkeitsansicht | Alle 18 Fertigkeiten tragen ihr festes Attribut. Sprachen und weitere Übungsarten sind erreichbar. | Komponententest mit lokalem ViewModel | Q10, Q30, Q229 |
| CT06 | F01-US04 | confirmed | Merkmals- und Ressourcendetails | MF1 verweist auf einen Spezialsinn, MF2 bleibt eingebettet, MF3 und MF4 werden als eigenständige Merkmale aufgelöst. Alle vier zeigen das Merkmal als Herkunft. Auslöseart und Kosten bleiben erkennbar. FK1–FK3 verweisen auf denselben einmal angezeigten Vorrat. D1–D3 liefern bei identischer `senseId` je Quelle getrennt 60, 120 und 90 Fuß. | Referenzauflösung, Mechanics für RE1–RE12, ViewModel- und Komponententests für GR1–GR6 und KO1–KO10 | Q42–Q47, Q130, Q136–Q140, Q141.3, Q141.5–Q141.11, Q227, Q229 |
| CT07 | F01-US05 | confirmed | Inventarberechnung | Verschachtelte Behälter zählen genau einmal. 20 GM mitgeführt und 100 GM im Lager ergeben 120 GM und 0,4 Pfund Münzlast. Warnung erst ab Überschreitung. | Mechanics mit Stapel-, Standort- und Grenzwertfällen | Q25–Q29, Q220 |
| CT08 | F01-US05, F01-US06 | confirmed | Effektgruppen und Platzbelegung | AB1–AB5 und IS1–IS5 gelten. Ein abgelegtes eingestimmtes Exemplar zählt weiterhin. Beschreibung allein kann die Pflicht begründen. | Mechanics mit getrennten Zuständen desselben Exemplars | Q23–Q24, Q95–Q98, Q221 |
| CT09 | F01-US07 | confirmed | Zauberwerte und Kapazitäten | ZR1–ZR5 gelten. Verschiedene Quellen desselben Zaubers behalten getrennte Werte. MC1 und MC2 unterscheiden sich. Paktmagie bleibt separat. | Mechanics mit gemischten Editionen und festen Quellenwerten | Q34–Q35, Q40–Q41, Q232 |
| CT10 | F01-US07 | confirmed | Zauberliste und Vorschau | Suche, Filter, Gruppierung und Vorbereitung stimmen. Grad 1–4 liefern 2W8 + 2 bis 8W8 + 2 gemäß SK1–SK5. Kapazitäten bleiben unverändert. | Echte Vorschauoperation und Komponententests mit lokalen Daten | Q36–Q39, Q222–Q223, Q232–Q233 |
| CT11 | F01-US08 | confirmed | Angriffsliste und Detail | Die Quelle ist gemäß Q33-V verfügbar und hat einen Angriffswurf oder ist favorisiert. WA2 steht in der Übersicht, beide Varianten im Detail. Situative Boni bleiben erkennbar. | Mechanics und ViewModel mit Waffen, Fähigkeiten und Zauberquellen | Q31–Q33, Q48–Q49, Q222–Q223, Q229–Q231, Q233 |
| CT12 | F01-US09 | confirmed | Profilansicht | Leere Bereiche entfallen. Reihenfolge und eigene Texte bleiben beim Sprachwechsel erhalten. Oda ist über ihre ID erreichbar. | Komponenten mit synthetischen Angaben, beide Sprachen | Q53–Q55, Q147–Q150 |
| CT13 | F01-US10 | confirmed | Notizsuche und Anzeige | Suche über Titel und Inhalt, kombinierte Filter und Anheftung funktionieren. Absätze und interne Verweise gemäß TF1 und TF8 bleiben lesbar. | Lokale Suchfälle und Storybook-Varianten | Q56, Q70 |
| CT14 | F01-US09, F01-US10, F01-US11 | confirmed | Interne Verweise | Umbenannte, gleichnamige und entfernte Ziele sowie eigene Beschriftungen erfüllen VT1–VT5. Die Notiz zur Fährglocke ist von Oda aus erreichbar. | Isolierte Verweisauflösung und Browserweg mit echtem Router | Q55–Q56a, Q69, Q218 |
| CT15 | F01-US01, F01-US11 | confirmed | Details und Browserverlauf | Direkte URL, Wechsel zur Quelle, Zurück sowie Filter-, Such- und Scrollzustand funktionieren. Weitere Bewegungsarten erscheinen nur im Detail. Der Wechsel zwischen NAV5 und NAV4 verwendet dieselben Charakterdaten und das gemeinsame Berechnungsergebnis weiter. | Playwright auf schmaler und breiter Ansicht, Maus, Touch und Tastatur | Q14, Q57–Q62, Q114 |
| CT16 | F01-US01, F01-US12 | confirmed | Migration, Seed und Lesezugriff | Migration, transaktionaler Paketimport und Seed laufen in dieser Reihenfolge auf leerer Datenbank. Rollen und Rechte bleiben getrennt. Wiederholung von Import und Seed ändert keine Daten. Ein Importfehler hinterlässt keinen Teilbestand. Doppelte IDs, zum Typ unpassende Dokumente und falsch typisierte Verweise scheitern. Die vollständigen, lesbaren Eintrags-IDs unterscheiden zwei Editionen derselben Klasse. Eigene Definitionen und Inventareinträge behalten ihre UUIDs. Gleichnamige, fachlich unabhängige Einträge haben unterschiedliche Schlüssel. Eine Umbenennung lässt die IDs unverändert. Miras Regelkontext bestimmt den lokalen Paketstand. Eine zweite Version derselben Sammlung im Kontext ist unzulässig. Fremdes Homebrew bleibt ausgeschlossen. Der PostgreSQL-Adapter löst für zwei getrennte Testkontexte mit jeweils eigener Schilddefinition dieselbe Zauber-ID auf die passende Fassung von Moonbeam auf. Ab CP14b teilen sich gleiche Inhalte desselben Eintrags eine gespeicherte Fassung. Eine im gewählten Paket fehlende Fassung wird abgewiesen. Die Homebrew-Revision bleibt gleich. Die Adapter prüfen für beide Herkunftsarten dieselben fachlichen Felder unter `data` und speichern sie ohne doppelte Verschachtelung. | Echtes isoliertes PostgreSQL, echte lokale Definitionen und Adapter | Q66, Q72, Q89–Q95, Q115–Q118, Q122, Q124, Q132–Q133, Q134.4–Q134.8, Q134.12, Q211–Q217, Q220, Q224–Q225, Q90-MG6 |
| CT17 | F01-US01, F01-US12 | confirmed | OpenAPI, HTTP und Fetch-Adapter | Gruppierte Antwort liefert benötigte Varianten einmal. Fehlende Pflichtdaten ergeben Vertragsfehler. 404, 503 und Abbruch bleiben unterscheidbar. | OpenAPI-Vergleich, echter HTTP-Handler, Fetch-Adapter mit kontrollierten Antworten | Q64–Q66, Q216–Q217, Q219, Q224–Q226, W03/T05–T06, T13 |
| CT18 | F01-US01, F01-US07, F01-US11 | confirmed | Anwendungsschicht bis zum ViewModel | Gemeinsame Ergebnisse liefern passende Ausschnitte für Übersicht, Quellen, Zauber und Kapazitäten. Inaktive Beiträge bleiben separat sichtbar. | Echte Mechaniken und Mapper, feste Eingaben ohne Vue und HTTP | Q81–Q83, Q99–Q104 |
| CT19 | F01-US01, F01-US11 | confirmed | Öffentliche Paket- und Feature-Grenzen | IM1–IM10, AP7, AP8, DG1 und DG3 gelten auch bei Aliasen, Typimporten, Re-Exporten und auflösbaren dynamischen Importen. Der Mapper ist über FP1 erreichbar, die Vue-Komponente über FP2. FP3 und DI1–DI4 sperren direkte und transitive UI-Abhängigkeiten einschließlich Typimporten. Der Schlüssel darf den Port als Typ importieren. IG1–IG5 sperren direkte Zugriffe der Komponenten auf Query und Anwendungsschicht. Nur asynchrone Komponenten dürfen fachliche Composables verwenden. Ab Einführung der Kompendiumspakete prüfen positive und negative Importfälle Q134.3-DG1 bis Q134.3-DG10. | Positiv- und Negativfälle mit echten Importregeln und Paketexporten | Q76, Q79, Q99–Q104, Q111–Q113, Q134.3, FE-4–FE-9 |
| CT20 | F01-US11, F01-US12 | confirmed | Storybook und berechnete Übersicht | Alle acht Ansichten bestehen TM1–TM3. Keine horizontal abgeschnittenen Inhalte. Fokus, Bedienung und Farbschema funktionieren. | 64 reguläre Storybook-Fälle, W03/T07 zusätzlich in der App, gezielte Sonderfälle | Q107, W03/T07 |
| CT21 | F01-US01, F01-US11, F01-US12 | confirmed | Browser bis PostgreSQL | Referenz-Seed sowie E1–E3 liefern die erwarteten Werte. Stärke 9 zeigt −1. Fehlende Figur, letzter gültiger Stand und erneutes Laden bleiben unterscheidbar. | Isolierte App-E2E mit getrennten, vorab geladenen Seeds, ergänzend Fake-Port und kontrollierte Zeit für Fehler und Wiederholung | Q105–Q107, W03/T02–T04, T06, T11–T14 |
| CT22 | F01-US01–F01-US12 | confirmed | Gesamter lesender Bogen | Alle acht Ansichten öffnen sich mit konsistenten Werten. Navigation, Verweise und Wechsel zwischen Sprache und Theme funktionieren ohne Spielstandsänderung. | Gezielte Playwright-Wege mit echter App, Backend und PostgreSQL | Q57–Q65, Q107 |
| CT23 | F01-US11 | open | Mobile Navigation | Alle acht Ansichten sind erreichbar. Die endgültige Belegung ist offen. | In der vorläufigen Variante NAV2 und NAV6–NAV8 über „Mehr“ erreichen und mit erhaltenem Kontext zurückkehren. | Q58, CT15, [R9](navigation.md#r9--designprüfung) |

## Architektur und Darstellungsverträge

### CT18 · Eingaben und Ergebnisse der Mapper

Den jeweiligen Mapper zuerst mit dem kleinsten gültigen Ausschnitt nach FI1–FI3 ausführen. Ein Objekt mit identischen Pflichtwerten und zusätzlichen, abweichenden Angaben außerhalb des Vertrags muss dieselbe Darstellung ergeben. Dazu reichen synthetische Eingaben ohne Store, vollständige Figur oder Server.

Für B03 den bereits bestimmten Modifikator an die Komponente übergeben und die Formatierung mit Vorzeichen prüfen. In NAV4 denselben Zauber mit unterschiedlichen Verfügbarkeitsgründen zweier Quellen anzeigen. Das Review prüft zusätzlich, dass weder Mapper noch Vue die Regel nachrechnen. Die Berechnung selbst prüfen CT01 und CT09–CT11.

### CT19 · Erlaubte und verbotene Wege

Die folgenden Fälle ergänzen die [Importregeln aus SP01](frontend.md). Direkte Importe und vollständige Abhängigkeitspfade getrennt prüfen. Für jeden Negativfall muss gemäß QA4 die erwartete Regel anschlagen. Ein unaufgelöstes Beispielmodul belegt keine Isolation.

| ID | Erlaubt | Abzuweisen |
|---|---|---|
| CT19-1 | Asynchrone Ansicht → fachliches Composable → Anwendungsschicht → öffentliche Charakterberechnung | Direkte Mechanics-Importe beider Komponentenarten oder Zugriff über einen weitergereichten Re-Export |
| CT19-2 | Eigenständig deklarierter, strukturell identischer ViewModel-Typ | Alias oder abgeleiteter Mechanics-Typ in IM8, auch über einen Mapper |
| CT19-3 | Synchroner Aufruf eines UI-Helfers für Übersetzung oder Fokus | UI-Helfer mit Zugriff auf fachliche Composables, Queries oder Anwendungsschicht. Direkter Zugriff einer Komponente auf Pinia Colada oder `fetch` |
| CT19-4 | Benannter Mapper über FP1, Komponente über FP2, Typimport des Ports durch das Schlüsselmodul | Wildcard-Re-Export, interne Query über FP1, Import des eigenen Einstiegspunkts oder transitiver Vue-Typ im Port |
| CT19-5 | Import schmaler fachlicher Eingabetypen durch IM7 | Import des vollständigen Charakter- oder Ergebnisvertrags durch einen untergeordneten Mapper |

Für die Zugriffskontrolle zählt, welcher Export tatsächlich verwendet wird. Ein öffentlicher Einstiegspunkt kann sowohl einen ViewModel-Typ als auch einen Mapper veröffentlichen. Der erlaubte Typimport gibt keinen Zugriff auf die Mapper-Funktion. Die absolute Framework-Isolation von FP1 gilt weiterhin für den gesamten Einstiegspunkt.

## Navigation, Profil und Medien

### CT15 · Navigation und Aktualisierung gemäß Q114

Den Direktaufruf einer Detail-URL und den Wechsel innerhalb des geöffneten Bogens getrennt prüfen. Im Browser die Charakteranfragen beobachten. Nach dem initialen Abruf dürfen NAV5 → NAV4 → Detail → Zurück ohne weitere Aktualisierungsanlässe keine zusätzliche Anfrage auslösen. Das erneute Öffnen des Bogens lädt aktuelle Daten gemäß W03/ID05.

Mit kontrollierter Quelle und Uhr die vertraglichen Aufrufe an der öffentlichen Grenze zwischen S4 und S5 beobachten. Interne Berechnungsschritte bleiben frei. Die Fälle gelten ab Einführung der jeweiligen Funktion.

| ID | Auslöser | Erwartung |
|---|---|---|
| Review-AR3.7a | Erster erfolgreicher Abruf | Eine vollständige Berechnung für den geöffneten Bogen |
| Review-AR3.7b | Ansicht wechseln | Bestehendes Ergebnis weiterverwenden |
| Review-AR3.7c | Sprache wechseln | Beschriftungen wechseln, das Ergebnis bleibt erhalten |
| Review-AR3.7d | Berechnungsdetail öffnen | Vorhandene Beiträge ohne Neuberechnung anzeigen |
| Review-AR3.7e | Die Testquelle liefert geänderte Berechnungsgrundlagen | Eine neue Gesamtberechnung aktualisiert alle betroffenen Anzeigen gemeinsam |
| Review-AR3.7f | Vorschaugrad ändern | Nur die Vorschauoperation ausführen. Gesamtberechnung und Kapazitäten bleiben unverändert. |

### CT12 · Anzeige der Gesinnung gemäß Q214

Für AL1 die Gesinnungszeile im Profil vollständig ausblenden und andere ausgefüllte persönliche Angaben erhalten. Für AL2 und AL3 in NAV7 „Neutral“ beziehungsweise „Gesinnungslos“ anzeigen. Beim Wechsel ins Englische „Neutral“ beziehungsweise „Unaligned“ prüfen. In NAV1 und allen kompakten Charakterköpfen bleibt die Gesinnung auch bei vorhandenem Wert ausgeblendet.

### CT12 · Optionale Körpermaße gemäß Q148

Für PR3 die synthetischen Werte `heightCm: 173` und `weightKg: 65` in beiden Sprachen als 173 cm und 65 kg anzeigen. Anschließend jede Angabe einzeln weglassen. Die jeweils andere bleibt sichtbar. Auch ohne beide Maße bleiben Miras Größenkategorie, die mitgeführte Last und die Traglast von 180 Pfund unverändert.

### CT12 · Freie Beschreibung des Aussehens gemäß Q149

Ein Profil nur mit `appearance.description` zeigt den persönlichen Text in beiden Sprachen unverändert. Fehlt die Beschreibung, bleiben vorhandene Angaben zu Körpermaßen, Farben und Besonderheiten sichtbar. Für fehlende Werte erscheinen keine leeren Beschriftungen.

### CT12 und CT16 · Bildreferenzen gemäß Q215 und MED2

Für PR1a, PR1b und BE6 unterschiedliche synthetische Bild-IDs aus PS-D2 laden und der richtigen Anzeige zuordnen. Das Charakterdokument enthält weder Bilddaten noch Objektschlüssel oder Auslieferungs-URLs. Bilder werden separat geladen. Fehlende optionale Bildreferenzen ändern weder die persönlichen Angaben noch die berechneten Charakterwerte. Lokale synthetische URLs getrennt von Storybook prüfen. Die folgenden beiden Prüfungen für den Medienendpunkt gehören erst zu MED3.

### CT12, CT16 und CT17 · MED3 mit synthetischen Bildern gemäß Q216

CT16 prüft mit PostgreSQL, dass ein zweiter Seed die Medien-IDs und Metadaten unverändert lässt. CT17 ruft Miras und Odas Porträts über den BFF mit dem echten Dateisystemadapter ab. Die Bilddaten stimmen jeweils mit `mira.png` und `oda.png` überein, der Medientyp mit `app.media.content_type`. CT12 prüft die Zuordnung der Bild-URLs zu Figur und Beziehung. Der Durchlauf benötigt keinen S3-Zugang.

### CT17 · MED3 mit Medienendpunkt gemäß Q217

Den OpenAPI-Vertrag für beide Abrufe prüfen. `GET /api/character` enthält die Medien-IDs ohne URLs und Speicherschlüssel. Der Frontend-Adapter bildet für jede vorhandene ID die passende URL. Ohne Referenz entsteht keine Bildanfrage. `GET /api/media/{mediaId}` liefert für freigegebene IDs das erwartete Bild. Eine gültige UUID eines fremden synthetischen Mediums gewährt keinen Zugriff auf dessen Daten.

## Verweise, Namen und Zauberlisten

### CT14 · Verweise auf Inventareinträge gemäß Q218

NV1 („Dieses Langschwert habe ich von Oda erhalten.“) über die UUID von IV4 im Fließtext und separat als verknüpften Inhalt prüfen. Beide Wege führen zu IV4. Nur IV4 zeigt den Rückverweis, auch bei geänderter Inventarreihenfolge. In einem zweiten Datenstand fehlt IV4. Die Notiz bleibt gemäß VT4 lesbar, IV5 übernimmt den Verweis nicht. Beim Heiltrankstapel IV2 bleibt der Verweis nach einer Mengenänderung mit gleicher UUID erhalten.

### CT14, CT17 und CT22 · Eigennamen gemäß Q219

API8 liefert für IV4 `customName` mit „Mondsplitter“ und für IV5 keinen Eigennamen. Beide verweisen auf dieselbe Definition. Im Inventar wechselt „Mondsplitter (Langschwert)“ zu „Mondsplitter (Longsword)“. Der automatische Verweis auf IV4 zeigt in beiden Sprachen „Mondsplitter“, der auf IV5 wechselt von „Langschwert“ zu „Longsword“. Bei geändertem Eigennamen folgt nur die automatische Beschriftung für IV4 der Änderung. „Odas Geschenk“ als eigener Linktext, die Zuordnung der Rückverweise und die berechneten Werte bleiben gleich.

### CT10 und CT11 · Verfügbarkeit

Für [ZV-T1–ZV-T6](../domains/mechanics.md) dieselben Quellenergebnisse in NAV4 und NAV3 verwenden. Den Vorschaugrad ändern und prüfen, dass Filter, Angriffsliste und Kapazitäten unverändert bleiben. Die Kosten einer zweiten Quelle dürfen eine fehlende Option der ersten nicht ersetzen.

### CT10 und CT11 · Favoriten je Zauberquelle gemäß Q223

Einen Seed mit Favorit ausschließlich für ZQ8 und ausreichender Kapazität verwenden. In IS5 zeigt der Favoritenfilter ZQ8, der Verfügbarkeitsfilter ZQ7 und die Kombination keinen der beiden Einträge. In IS3 zeigt die Kombination nur ZQ8. Im Prüffall ohne Angriffswurf erscheint in B08 bei IS5 keine der beiden Varianten, bei IS3 nur ZQ8. Ein zweites Schild derselben Definition und ein weiterer Zauber desselben Exemplars übernehmen die Markierung nicht. Die Gruppierung nach Grad oder Quelle ändert die Zuordnung nicht.

### CT10 und CT11 · Inaktive Gegenstandsquellen gemäß Q222

B10 zeigt ZQ7 und ZQ8 in beiden Gruppierungen aus Q36. Bei ZQ8 steht „Nicht mitgeführt“, in den Details „Familienanwesen“. Mit dem Filter „Nur verfügbare“ bleibt ZQ7 sichtbar. Fehlt ZQ7 in einem zweiten Datenstand, erscheint ZQ8 weiterhin in der Standardansicht und Moonbeam entfällt bei aktivem Filter. B08 schließt ZQ8 auch bei einer Favoritenmarkierung aus. Mit oder ohne Filter in B10 gelten für ZQ7 unabhängig davon Q32 und Q33.

## Regression und Testisolation

- **RG1** W03/T02–T04 und T14 gelten weiterhin für die sichtbaren Ergebnisse aus PostgreSQL. Ab LA1 stammen die Werte aus den fachlichen Eingaben. Stärke 9 ergibt im separaten Prüffall den Modifikator −1.
- **RG2** Die Vertragsprüfungen für OpenAPI, Adapter und Anfragezustand aus W03/T05–T06, T11 und T13 schließen verschachtelte Eingaben und referenzierte Definitionen ein. Ein Test mit Fake-Port ersetzt die Browserstrecke mit PostgreSQL nicht.
- **RG3** Die Importprüfungen decken je Rolle erlaubte und verbotene Kombinationen mit echter Paketauflösung ab. Sie erkennen tiefe Pfade und Umgehungen der öffentlichen Einstiegspunkte.
- **RG4** T07 und T12 aus W03 bleiben für Navigation, Sprache, Farbschema und Darstellung relevant. Während des Ausbaus jede neue Ansicht in Storybook und ihren fachlichen Weg in der App prüfen. LA12 führt die Nachweise zusammen.
- **RG5** Für jeden unabhängigen Fall ein frischer Ausgangszustand. Bei E1–E3 vor dem Start des Lesetests nur eine Grundlage im synthetischen Seed variieren. Während der Browserprüfung ausschließlich über DB20 lesen. Ein erneuter Abruf liefert dieselben Werte. Erwartete Werte aus Q106 und den jeweiligen Beispielen ableiten, ohne dieselbe Produktionsfunktion zur Bestimmung des Sollwerts aufzurufen.

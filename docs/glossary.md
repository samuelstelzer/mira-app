# Glossar

| ID | Begriff | Bedeutung |
|---|---|---|
| G01 | Account / Profil | Identität und persönliche Einstellungen eines Nutzers. |
| G02 | Charakter | Eigenständige Spielfigur eines Accounts. Die spätere Kampagnenzuordnung ist optional. |
| G03 | Spielstand | Momentane Werte wie Trefferpunkte, Vorräte und verbleibende Anwendungen. Unbekannt, null verbleibend und vollständig aufgefüllt sind unterschiedliche Zustände. |
| G04 | Regelpaket | Unveränderlicher, versionierter JSON-Bestand einer Sammlung. Eine Version kann mehrere Editionen enthalten. |
| G05 | Override | Nachvollziehbare Ausnahme zu einem berechneten Wert oder einer Regel. |
| G06 | Gegenstandsdefinition | Wiederverwendbare Eigenschaften eines Gegenstandstyps. |
| G07 | Inventareintrag | Konkreter Besitz mit Menge, eigenen Eigenschaften und eindeutiger Referenz zur Definition. |
| G08 | Loot | Später vom DM für einen Encounter geplante Beute. Erst mit der Vergabe entsteht Besitz. |
| G09 | BFF | Backend for Frontend. Das Backend bündelt die für eine Ansicht benötigten Daten. Der W03-Prototyp verwendete FastAPI. Die Zielarchitektur sieht Fastify vor. |
| G10 | Port | Vom Fachmodul definierte Schnittstelle zu einer externen Datenquelle oder Wirkung. |
| G11 | Synchronisation | Lokale und serverseitige Änderungen zusammenführen. Ein Backup erlaubt zusätzlich die Rückkehr zu einem älteren Stand. |
| G12 | Bloodied | Im Live-Profil des Session-Modus und im späteren Initiative-Tracker erscheint ein visueller Hinweis, wenn die bekannten aktuellen TP unter der Hälfte der maximalen TP liegen. Er hat keine Regelauswirkung und wird nicht gespeichert. |
| G13 | Dunkelmodus / Dark mode | Der Schalter zeigt den aktuellen Modus. Aktiv bedeutet `dark` (Mond), inaktiv `light` (Sonne). Mondwacht bezeichnet den gemeinsamen Entwurf für beide Modi. |
| G14 | Session-Modus | Digitaler Ersatz für den Papierbogen am Tisch. Spieler verfolgen Zauber, Zustände, TP und Inventar zunächst asynchron. |
| G15 | Character Sheet | Lesender Charakterbogen. W03 zeigt die Übersicht, F01 ergänzt Quellen und verknüpfte Ansichten. Aktuelle TP und Kampfzustände gehören zum Session-Modus. |
| G16 | Initiativebonus | Vorzeichenbehafteter Gesamtbonus auf die Initiative. Der Charakterbogen zeigt ihn als „Initiative“. Das gewürfelte Ergebnis gehört zum Initiative-Tracker. |
| G17 | Kompendium | Redaktionelle Wissensbasis mit Quellen, lokalisierten Texten, Schemas und Builder im App-Monorepo. |
| G18 | Sammlung / Collection | Einträge eines Namensraums, die zusammen als Paket versioniert werden. |
| G19 | Eintrag / Entry | Eigenständig adressierbarer Inhalt einer Sammlung. Die ID wählt eine konkrete Variante. Der Inhalts-Hash kennzeichnet ihre Fassung. |
| G20 | Eintragsschema | TypeBox-Beschreibung der zulässigen Daten und Verweisfelder eines Eintragstyps. Ein PostgreSQL-Schema bezeichnet dagegen einen Namensraum für Datenbankobjekte. |
| G21 | Grundregel / Rule | Parameter einer allgemeinen Mechanik, etwa die Faktoren für Traglast. |
| G22 | Regelsatz / RuleSet | Auswahl von Grundregeln über typisierte Verweise. |
| G23 | Regelkontext / RuleContext | Paketstände, erlaubte eigene Definitionen, Regelsatz und gezielte Ersetzungen für eine Figur oder später eine Kampagne. |
| G24 | Homebrew | Eigene Definitionen mit UUID und Revision innerhalb eines Regelkontexts. Eine kopierte Vorlage bleibt als Herkunft nachvollziehbar. |
| G25 | Regelkern / Mechanics | Reine TypeScript-Funktionen für gemeinsame Kreaturenregeln und charakterspezifische Berechnungen. Ergebnisse enthalten Beiträge und Quellen. |
| G26 | Charakterdokument | JSONB-Daten der Figur mit Basiswerten, Herkunft, Stufen und Entscheidungen. Teilt seine Revision mit der Charakterzeile. |
| G27 | Gewährung / Grant | Eine konkrete Quelle stellt ein Merkmal, einen Zauber oder eine andere Wirkung bereit. Kosten und Bedingungen können je Gewährung abweichen. Der Gewährungsschlüssel ist innerhalb der unmittelbar gewährenden Definition über alle Listen und Stufen hinweg eindeutig. |
| G28 | Erwerb | Konkretes Vorkommen einer erworbenen Option bei einer Figur. Gespeicherte Erwerbe besitzen eine stabile UUID. Rein abgeleitete Gewährungen entstehen aus den Definitionen. |
| G29 | Revision | Änderungsstand eines Datensatzes. Die Strukturversion beschreibt das Format seines Dokuments. |
| G30 | Attribut / Ability | Eine der sechs Grundeigenschaften. Ein Merkmal heißt im Fachmodell `feature`, ein Talent `feat`. |

## Begriffe für die Umsetzung

| ID | Begriff | Bedeutung |
|---|---|---|
| G31 | Wahl / Choice | Eine Definition beschreibt die möglichen Antworten. Der lokale Schlüssel bleibt beim Umbenennen oder Umsortieren stabil. |
| G32 | Auswahl / Selection | Die tatsächlich gegebene Antwort einer Figur im jeweiligen Erwerbskontext. |
| G33 | Effekt / Effect | Einzelne typisierte Wirkung einer Quelle. Eine Effektgruppe bündelt Wirkungen mit denselben Voraussetzungen. |
| G34 | Modifikator / Modifier | Ein typisierter Effekt verändert eine bestimmte Größe. Der Attributmodifikator ist dagegen das aus dem Attributswert berechnete Ergebnis. |
| G35 | Zauberquelle | Konkrete Gewährung eines Zaubers mit eigenen Bedingungen und Kosten. Mehrere Quellen können auf dieselbe Definition verweisen. Eine Quelle ist in F01 verfügbar, wenn sie aktiv ist, der Vorbereitungsstatus passt und mindestens ein zulässiger Einsatz mit den maximalen Kapazitäten möglich ist. |
| G36 | Ressourcenvorrat | Konkrete Ressource einer Quelle. Eine Bindung ordnet den Ressourceneingang eines Merkmals einem Vorrat zu. |
| G37 | Stufenhistorie | Geordnete Charakterstufen mit eigener ID. Ihre Anzahl bestimmt die Gesamtstufe. Die Anzahl je Klasse bestimmt deren Klassenstufe. |
| G38 | Stufenprogression | Fachliche Werte ab bestimmten Stufengrenzen. Die Mechanik legt fest, welche Stufe zählt. |
| G39 | Charakterherkunft | Spezies, Hintergrund, Erschaffungsregeln und zugehörige Entscheidungen. Die persönliche Biografie steht im Charakterprofil. |
| G40 | Interner Verweis | Zieltyp und stabile Ziel-ID verbinden Inhalte unabhängig von der URL. Ein Rückverweis führt vom Ziel zur verweisenden Notiz. |
| G41 | ViewModel | Eigenständiger Darstellungsvertrag für eine Ansicht. Er kann dieselben Felder wie ein Fachergebnis haben und enthält keine Spiellogik. |
| G42 | Frontend-Anwendungsschicht | Frameworkunabhängiger TypeScript-Code koordiniert Berechnung und Mapper. Ein Composable verbindet ihn mit der reaktiven Oberfläche. |
| G43 | UI-Composable | Kapselt reaktives Darstellungsverhalten wie Fokusführung oder Übersetzung unabhängig von fachlichen Abfragen und Berechnungen. |
| G44 | Fachliches Composable | Koordiniert den reaktiven Datenfluss zwischen Abfrage, Anwendungsschicht und asynchroner Ansicht. |
| G45 | Inhalts-Hash | SHA-256 über Schema-Version und vollständige fachliche Daten eines Eintrags. Zusammen mit der ID bezeichnet er eine Fassung. |
| G46 | Paketprüfsumme | SHA-256 über alle ausgelieferten JSON-Bytes eines Regelpakets einschließlich Manifest und Inhalts-Hashes. |

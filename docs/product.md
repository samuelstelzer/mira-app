# Produkt und Abnahme

## Nutzer und Ziel

**E1** Die erste Gruppe spielt am Tisch. Ein Spieler möchte einen vorhandenen Papierbogen übernehmen, den Fortschritt zuverlässig sichern, sich am Rechner vorbereiten und am Handy während der Runde mit wenigen Eingaben spielen. Perspektivisch sollen weitere private Gruppen dieselbe Plattform verwenden. Der Arbeitstitel ist Mira.

**E2** D&D 5e (2014) und 5.5e (2024) mit gemischten Mechaniken. Die App berechnet Werte, macht Vorschläge und lässt begründete manuelle Abweichungen zu. Sie muss auch Figuren unterstützen, deren Herkunft, Fähigkeiten oder Gegenstände von Standardregeln abweichen. Unbekannte Angaben dürfen offenbleiben. Ein vollständiger Regelautomat wäre zu groß für den Einstieg.

## MVP · Playermanagement ohne KI

Die Richtung ist festgelegt. Die folgende Aufteilung ist die Arbeitsgrundlage für den ersten Release. Die genaue Release-Grenze der späteren Schritte kann nach dem ersten Durchstich angepasst werden.

| ID | Bedarf | Prüfbarkeit |
|---|---|---|
| P01 | Registrierung mit freigegebener E-Mail, Passwort, Login und persönlichem Profil | Nicht freigegebene Nutzer erhalten keinen Zugang. Kein Admin-UI nötig. |
| P02 | Mehrere eigene Charaktere | Zwischen Figuren wechseln, bearbeiten, archivieren. Keine Pflichtkampagne. |
| P03 | Manueller Charakterbogen | Bestehende Figur auf beliebiger Stufe erfassen. Attribute, Modifikatoren, Skills, Saves, Übung, AC, Bewegung, Sprachen und Merkmale anzeigen. |
| P04 | Geführte Erstellung | Ziel E3a. Zunächst manuelle Übernahme priorisieren, vollständigen Assistenten später planen. |
| P05 | Levelaufstieg | Stufe, TP-Wurf oder Festwert, Boni und Entscheidungen dokumentieren. Berechnung vor Bestätigung anzeigen. Frühere unbekannte Einzelwürfe nicht erfinden. |
| P06 | Inventar und Vermögen | Menge, Ausrüstung, eigene Gegenstände und Gold verwalten. Verbrauch in der Spielansicht mit einem Tipp. |
| P07 | Ressourcen und Rast | Aktuelle und maximale TP, Trefferwürfel, Zauberplätze, klassenbezogene Vorräte. Kurze und lange Rast anhand konfigurierter Regeln. |
| P08 | Zauber | Vorbereitung von dauerhaften Eidzaubern trennen. Verbrauch eines Platzes und Vorbereitung unabhängig behandeln. |
| P09–P10 | Hintergrund und private Notizen | Persönlichkeit, Aussehen, Sitzungsziele und private Einträge pro Figur. |
| P11 | Mobile Spielansicht | Zentrale Werte, häufige Aktionen, sichtbarer Synchronisationszustand. |
| P12 | Sicherung | Private Online-Persistenz, JSON-Export und validierter Import. Vor einem Überschreiben Konflikte sichtbar machen. |
| P13 | Deutsch und Englisch | Sprachunabhängige IDs und Werte. Sekundärbegriff optional per Tooltip, Touch und Tastatur. |
| P14 | Hausregeln | Regelquelle und Ausnahme pro Merkmal. Berechnungsgrundlage und manuelle Korrektur erkennbar. |
| P15 | Offline-Spiel | Bereits geladene Figur anzeigen und verändern. Erstellung und umfangreiche Bearbeitung dürfen online bleiben. |
| P16 | Verlauf | Mindestens einen früheren Stand wiederherstellen können. Umfang der Historie noch offen. |
| P17 | Portraits | Optional, manuelle Bilder erst nach Klärung von Speicherung und Zugriff. |
| P18–P19 | Kampagnen, Admin, DM, KI | Ausdrücklich außerhalb des MVP. Auch keine Live-Encounter, Würfelsimulation oder vollständige Wiki-Oberfläche. |

## Charakterbogen und Spielbetrieb

- **F01 · Character Sheet** Der [Prototyp W03](../specs/2026-12-14_W03_character-play-view.md) zeigt Name, Stufe, maximale TP, Rüstungsklasse, Initiative, Gehbewegung und sechs Attribute mit Modifikatoren. Der [vollständige lesende Bogen](../specs/character-sheet/README.md) erklärt die Werte anhand ihrer Quellen und verbindet Fertigkeiten, Merkmale, Inventar, Zauber, Angriffe, Profil und Notizen in acht Ansichten. Die Spielerin kann Kosten und Kapazitäten vergleichen und zu ihrer Ausgangsansicht zurückkehren. Die Vorschau verändert keinen Spielstand. Die Abnahme verwendet ausschließlich synthetische Daten.
- **F02 · Session-Modus** Während der Runde am Tisch ersetzt die App den Papierbogen. Spieler verfolgen Zauber, Zustände, Trefferpunkte und Inventar zunächst asynchron. Die Live-Ansicht des eigenen Profils zeigt den aktuellen Spielstand. Gemeinsame Echtzeitübertragung und Offline-Synchronisation sind getrennte Ausbauschritte.
- **F03 · Initiative-Tracker** Später zeigt er Reihenfolge und kampfrelevante Zustände. Der Hinweis Bloodied gehört in diese Ansicht und in das Live-Profil von F02. Der Tracker bleibt außerhalb des MVP.

Der [Prüfplan für F01](../specs/character-sheet/testing.md) gilt für den lesenden Ausbau. Die folgenden AT-Szenarien beschreiben darüber hinaus das Produktziel einschließlich Bearbeitung, Konten und Offline-Betrieb.

## Abnahmeszenarien mit synthetischen Testdaten

- **AT1** Ein Nutzer startet mit drei Heiltränken und einem großen Heiltrank. Nach einem Tipp stehen dort zwei und eins. Kein automatischer Heilwurf. Bei null stoppt der Verbrauch. Nach Neuladen und nach Anmelden auf einem zweiten Gerät zeigt die App den bestätigten Stand.
- **AT2** Ein bereits geladener Charakter bleibt ohne Netz nach einem App-Neustart verfügbar. Verbrauch, TP-Änderung und Rast bleiben erhalten. Die Oberfläche zeigt ausstehende Änderungen. Wiederholte Übertragung nach verloren gegangener Antwort verbraucht keinen zweiten Trank.
- **AT3** Gerät A und Gerät B ändern denselben Stand. Eine veraltete Änderung darf die neuere nicht unbemerkt löschen. Bei unvereinbaren Änderungen beide Varianten bewahren und eine nachvollziehbare Auflösung anbieten. Kein Echtzeit-Multiplayer im MVP.
- **AT4** Sprachwechsel, Export und erneuter Import erhalten IDs, Freitext, unbekannte Mengen, Regelversionen und Overrides. Ein ungültiger Import lässt die bestehende Figur unverändert.
- **AT5** Nutzer B erhält auch mit bekannter Objekt-ID keinen Lese- oder Schreibzugriff auf A. Nach Kontowechsel keine fremden Notizen oder Cache-Daten anzeigen. Ungesendete Änderungen vor einem Abmelden berücksichtigen.
- **AT6** Temporäre TP, Basiswerte und permanente Boni getrennt behandeln. Beim Stufenwechsel den Konstitutionsbonus und einmal pro Stufe geltende Boni genau einmal anwenden. Unterschiedliche Editionen für Heilung und andere Fähigkeiten dürfen nebeneinander bestehen.
- **AT7** Eine Wiederherstellung aus Sicherung in isolierter Umgebung tatsächlich testen. Ein erfolgreiches Speichern oder Synchronisieren allein genügt als Nachweis nicht.

## Spätere Vision

| ID | Richtung |
|---|---|
| E3b–E3c | Kampagnen mit Einladungen. Eine Figur kann unabhängig existieren oder höchstens einer Kampagne gleichzeitig angehören. Kopien ermöglichen abweichende Entwicklung. |
| E3d | DM liest Spielwerte und Inventar, erstellt und vergibt Gegenstände und plant Loot. Keine beliebige Bearbeitung fremder Charakterwerte. |
| E3e | Mitspieler sehen Profil, Klasse, Stufe, Volk und sichtbare Zustände. Später individuelle Sichtbarkeit. |
| E8a | Plattform-Admin und Kampagnen-DM sind unabhängig. Ein Spieler kann Admin sein, ein DM benötigt keine Adminrolle. Admin lädt Nutzer ein und verteilt Rollen. Keine automatischen Rechte auf private Notizen oder DM-Geheimnisse. |
| M3–M5 | Kampagnen-Wiki mit getrennten Sichten, Karten, Orten, NPCs, Quests, Rückblick, Sitzungsplanung, privaten Zielen, Journal und Galerie. |
| M6–M8 | DM plant und leitet Begegnungen am Laptop. Spieler sehen am Handy Initiative und öffentliche Zustände. Erinnerungen, Kartenwechsel und optionales Würfeln. |
| M9–M10 | Regel-Wiki, Quellenlinks und später optionale KI für Beschreibungen, Zusammenfassungen und Bilder. Private Inhalte nur nach gezielter Freigabe teilen. |

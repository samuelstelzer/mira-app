# Prüffälle · Persistenz und Referenzintegrität

[Persistenz und Referenzintegrität](README.md) · [Gemeinsame Kriterien CT01–CT23 und Testgrenzen](../character-sheet/testing.md)

Die folgenden Fälle konkretisieren die genannten CT-IDs. Sie gelten ab dem Abschnitt, der die jeweilige Fähigkeit einführt. Für LA-K gilt der Umfang aus [Q135](../compendium/README.md). Über die Paketauflösung hinausgehende Fälle wie die Anzeige eines Zaubers oder die Speicherung der Stufenhistorie folgen mit dem jeweiligen Fachumfang. Q207–Q209 mit eigenen Regelsätzen und Ersetzungen gehören zu GM3. Für LA-K genügen genau ein gültiger Standardregelsatz je Seed-Kontext und die Ablehnung fehlender, fremder oder falsch typisierter Pflichtziele.

## Regelkontext und Herkunft

### CT16 · Herkunft ohne Datenbankabhängigkeit gemäß Q206

Eine synthetische Anpassung gegen ein Original aus einer anderen Sammlung bauen. Das geprüfte Paket mit allen erforderlichen Abhängigkeiten in eine leere Datenbank ohne Original importieren (HR8). Die ID in `data.adaptation.sourceId` bleibt erhalten. Der Import erzeugt dafür weder eine Zielidentität noch eine Zeile in `compendium.entry_references`. Anschließend das Original installieren, aber im Regelkontext inaktiv lassen (HR7). Erst im Kontext mit aktivem Original erscheint der Link. Die gespeicherte Anpassung bleibt unverändert.

Für den Schild aus B2 die Herkunft der Vorlage einschließlich ihres Stands im JSONB der Homebrew-Metadaten prüfen. In `homebrew.entry_references` bleibt der erforderliche Verweis auf Moonbeam erhalten. Die Vorlage erzeugt keine Beziehung. Fehlt Moonbeam, schlägt die Prüfung trotz vorhandener Herkunftsangabe fehl.

### CT03 und CT16 · Herkunft des gewählten Regelsatzes gemäß Q207

Neben dem Kompendiumsfall aus Q169 einen eigenen Regelsatz im synthetischen Regelkontext laden. Er verweist für GR01 auf eine Grundregel desselben Homebrew-Kontexts und für GR02 auf eine Kompendiumsregel. Für GR01 im Kontext eine weitere passende Ersatzregel auswählen. Deren Werte gelten, GR02 bleibt unverändert. Der ursprüngliche Regelsatz behält seine Verweise.

In unabhängigen Prüffällen einen Regelsatz eines fremden Kontexts, eine darin unzulässige Grundregel aus einem anderen Kontext und einen Eintrag vom Typ `rule` als gewählten Regelsatz zurückweisen.

### CT16 · Exklusive Regelsatzauswahl gemäß Q208

Auf der migrierten Datenbank je einen Kontext mit einem Regelsatz aus dem Kompendium und einem eigenen Regelsatz gemäß Q207 einrichten. Eine zweite Zeile für denselben Kontext, beide oder keine gesetzte Zielspalte sowie unbekannte Fremdschlüssel müssen auf Datenbankebene scheitern. Die Vollständigkeitsprüfung erkennt einen Kontext ohne Zuordnungszeile. Die Wiederholung des F01-Seeds erhält die gültige Auswahl und den Änderungsstand.

### CT03 und CT16 · Relationale Ersetzungen gemäß Q209

Für denselben Kontext eine Traglastregel aus dem Kompendium und eine Einstimmungsregel aus Homebrew verknüpfen. Der gemeinsame Abruf muss beide Ersetzungen und die übrigen Regeln aus dem gewählten Regelsatz auflösen. Eine weitere Ersetzung derselben Mechanik im selben Kontext scheitert am Primärschlüssel. In einem zweiten Kontext ist sie zulässig. Keine oder zwei gesetzte Zielspalten und unbekannte Ziel-IDs in getrennten Fällen auf Datenbankebene abweisen.

Der Adapter weist eine vorhandene Zeile mit falschem Eintragstyp oder unpassender Mechanik zurück. Ohne Zeile für `attunement` gilt wieder die Regel des gewählten Regelsatzes. Die Traglastregel bleibt wirksam.

### CT16 · Persönlicher Regelkontext gemäß Q210

Auf der migrierten Datenbank eine Figur ohne Kontext, eine mit unbekannter Kontext-ID und eine zweite Figur mit Miras persönlicher Kontext-ID jeweils zurückweisen. Zwei synthetische Figuren mit verschiedenen persönlichen Kontexten können denselben Paketstand verwenden. Der Abruf berücksichtigt je Figur nur die eigenen Ersetzungen und Homebrew-Definitionen. Nach erneutem Seed bleibt Miras Zuordnung erhalten.

## Charakterzeile, Stufen und lokale Identitäten

### CT01 und CT16 · Gemeinsame Charakterzeile gemäß Q211

Für Mira nach Migration und Seed genau eine Zeile in `app.characters` mit Name, persönlichem Regelkontext, JSONB-Dokument und gemeinsamen Metadaten prüfen. Ein fehlendes Dokument muss abgewiesen werden. API7 bezieht den Namen aus der relationalen Spalte und die Stufenhistorie aus `data`. Ein erneuter Abruf mit Neuberechnung der Werte lässt `revision` und `updated_at` unverändert.

### CT01 und CT16 · Speichergrenzen der Charakterzeile gemäß Q212

Ab LA1 nach der Migration für das Charakterdokument die Spalten aus Q211 prüfen. Die W03-Spalten für Gesamtstufe, Attributswerte, maximale TP, RK, Initiative und Geschwindigkeit entfallen. ID und Name lassen sich ohne `data` abfragen. Der gemeinsame Abruf verwendet für CF5–CF10 das Charakterdokument. Die Mechanics liefern aus Miras Eingaben die Referenzwerte für CF11 und CF12, ohne sie im Dokument zu speichern.

### CT01 und CT16 · Optionale Gesinnung gemäß Q213

Alle zehn Werte des Typs `Alignment` von PS-D2 über API7 unverändert übertragen. Bei AL1 bleibt das Feld auch in der Antwort abwesend. AL2 und AL3 bleiben voneinander und von AL1 unterscheidbar. Ein unbekannter Bezeichner scheitert an der Vertragsprüfung.

### CT02, CT16 und CT17 · Stufen-IDs gemäß Q162

Für SH1–SH5 fünf unterschiedliche Stufen-IDs aus PS-D2 über API7 laden. Auch die erste Stufe ohne TP-Wurf besitzt eine UUID. In einem zweiten synthetischen Dokumentstand die Einträge LI3 (Schurke) und LI4 (Waldläufer) vertauschen. Die Zuordnung einer Wahl an LI4 bleibt über dieselbe Stufen-ID und denselben Wahlschlüssel erhalten. Die Charakterstufe von LI4 wechselt von 4 auf 3. Bei E2 bleibt die ID des korrigierten Eintrags gleich. Ein neuer Eintrag hat eine eigene ID.

### CT16 und CT17 · Lokale Referenzen im Charakterdokument gemäß Q163

Zwei Stufen derselben Klasse und zwei Erwerbe desselben Talents mit jeweils verschiedenen UUIDs eindeutig auflösen. Doppelte Stufen-IDs, doppelte Erwerbs-IDs und fehlende Pflichtverweise in getrennten Fällen beim Backend-Adapter abweisen. Nach einem Wechsel des Dokumentstands dürfen entfernte Erwerbe über einen temporären Index nicht mehr erreichbar sein. PS-D2 und die API-Antwort enthalten keine abgeleiteten Indizes.

### CT02 und CT17 · TP-Wurf der Charakterstufe gemäß Q159

Für ML1–ML5 über API7 prüfen, dass `hitPointRoll` auf der ersten Charakterstufe fehlt und danach direkt an den Stufen die Zahlen 6, 5, 7 und 4 stehen. Mit KON 14 ergeben sich 42 maximale TP. Im Mehrklassenfall SH1–SH5 steht auf der ersten Schurkenstufe der Wurf 5. Für E2 nur `hitPointRoll` auf der fünften Stufe auf 5 ändern und 43 maximale TP nachweisen.

### CT02, CT16 und CT17 · Gespeicherter TP-Ausgleich gemäß Q180 und Q180.1

Für HP2 die Felder `hitPointRoll` und `hitPointRollAdjustment` mit jeweils 1 getrennt aus PS-D2 über API7 laden. Nach der KON-Änderung in HP3 bleiben beide Felder unverändert und die Figur hat 12 maximale TP. Bei gleichem Wurf, ursprünglichem Ausgleich 0 und aktueller KON 10 ergeben sich 11 maximale TP. Wiederholtes Auswerten oder eine geänderte Grundregel für den Mindestzuwachs darf keinen früheren Ausgleich neu bestimmen.

### CT02, CT16 und CT17 · Pflichtfelder der Stufenhistorie gemäß Q181

Für ML1 müssen beide Felder HF1 und HF2 in PS-D2 und API7 fehlen. Für ML2–ML5 muss neben dem jeweiligen Wurf eine numerische `0` als Ausgleich erhalten bleiben. Das gilt auch im Mehrklassenbeispiel SH1–SH5 beim Einstieg in die Schurkenklasse auf Charakterstufe 3 mit Wurf 5. Für jede Feldart separat prüfen, dass ein fehlender Wert oder `null` ab Charakterstufe 2 abgewiesen wird. Keinen Ersatzwert ergänzen.

## Wahlen, Erwerbe und konkrete Quellen

### CT01 und CT16 · Quellen der Herkunftswahlen gemäß Q153

Bei Mira (EK3) die Attributswahl aus QS3 laden und prüfen, dass QS1 weder eine weitere Erhöhung noch ein zusätzliches Herkunftstalent beisteuert. Für EK5 mit einem synthetischen Hintergrund ohne Erhöhungen und ohne Talent beide Antworten aus QS1 laden. In beiden Fällen muss jede Erhöhung genau einmal wirken. Eine Wahl der Spezies bleibt in QS2 erhalten.

### CT16 · Lokale Wahlschlüssel und konkrete Erwerbe gemäß Q153.1–Q153.3

Für zwei Erwerbe desselben synthetischen Talents unter `spellcastingAbility` unterschiedliche Zauberattribute speichern. Beide `selections`-Objekte müssen nach dem Laden die jeweils richtige Entscheidung liefern, auch nach Umordnung und Übersetzung der Wahlmöglichkeiten. Der Schlüssel steht pro Antwort nur als Eigenschaftsname im Objekt. Bei `selections.originFeat.featId` müssen der lokale Schlüssel `originFeat` und der Wert `core:feat:magic-initiate:2024` unverändert erhalten bleiben.

### CT16 · Stabile Erwerbs-IDs gemäß Q154

Zwei Erwerbe desselben synthetischen Talents mit verschiedenen UUIDs und je einem eigenen Vorrat gemäß RS1 aus PS-D2 über API7 laden. Die UUIDs müssen bei erneutem Abruf, Umsortierung und wiederholter Auswertung unverändert bleiben. Über jede UUID müssen sich die zugehörige Antwort auf `spellcastingAbility` und der jeweilige Vorrat eindeutig zuordnen lassen. Dasselbe für zwei Erwerbe eines synthetischen Merkmals prüfen.

### CT16 · Herkunft eingebetteter Erwerbe gemäß Q155

Für eine synthetische Figur ER1 beim Hintergrund und ER2 bei einer Charakterstufe hinterlegen. Beide Erwerbe verweisen auf dasselbe Talent. Beim gemeinsamen Auswerten müssen beide jeweils einmal mit ihrer UUID, der richtigen Quelle und ihrer eigenen Auswahl erscheinen. Eine zentrale Liste im Charakterdokument ist dafür nicht erforderlich.

### CT16 und CT17 · Metadaten gemäß Q156

Für ER1 und ER2 die gespeicherten Daten und die Darstellung in API7 prüfen. Die UUID steht am jeweiligen Erwerb. Unter `selections.spellcastingAbility` steht allein das gewählte Zauberattribut. Weder Erwerb noch Antwort enthalten technische Zeitstempel, Benutzer- oder Sitzungsangaben. Beim Lesen bleiben die Zeitstempel und die Revision des Charakterdokuments unverändert.

### CT16 · Gespeicherte Erwerbe und abgeleitete Gewährungen gemäß Q157

Q157-PE1 bis Q157-PE3 ohne gespeicherten Erwerb auswerten. Die Wirkung muss mit ihrer Quelle erscheinen, ohne dass die Auswertung eine UUID erzeugt. Für Q157-PE4 bis Q157-PE8 die gespeicherte Identität beibehalten und jede Gewährung genau einmal berücksichtigen. Zwei Antworten innerhalb desselben Talents gehören zu derselben Erwerbs-ID. Eine Attributswahl in QS3 benötigt keinen zusätzlichen Erwerb. Den individuellen Vorrat aus Q157-PE7 vom bloßen Zugriff auf einen gemeinsamen Klassenvorrat unterscheiden.

### CT16 · Gewählter Erwerb als Antwort gemäß Q158

Für EC3 den Erwerb direkt aus `origin.selections.originFeat` laden. UUID, `featId` und die innere Auswahl `selections.spellcastingAbility` müssen ohne zweite Ablage zusammenbleiben. Die Auswertung zählt den Erwerb einmal. SA4 mit einem gewählten Merkmal und SA5 mit zwei getrennten Erwerbs-IDs prüfen. Bei einem fest gewährten Talent gemäß Q157-PE6 muss die innere Wahl ohne äußere Talentwahl auswertbar bleiben.

### CT16 · Gewählte und fest gewährte Erwerbe gemäß Q160

Für EK3 das fest gewährte Talent aus `origin.background.acquisitions.originFeat` samt innerer Wahl laden. Für EK5 mit EC3 das gewählte Talent aus `origin.selections.originFeat` laden. In beiden Fällen muss der Erwerb mit seiner UUID und der zugehörigen inneren Wahl genau einmal erscheinen. Für Q157-PE1 darf kein zusätzlicher Eintrag in `acquisitions` erforderlich sein.

### CT16 · Identität einer Wahl gemäß Q161

Zwei Dokumentstände mit derselben Herkunftswahl `originFeat` und unterschiedlichen erworbenen Talenten vergleichen. Der lokale Schlüssel bleibt gleich, die Erwerbs-IDs unterscheiden sich. Bei zwei Ständen desselben Erwerbs mit unterschiedlicher Antwort auf `spellcastingAbility` bleibt seine UUID gleich. Beide Fälle müssen ohne eigene Auswahl-ID und ohne Ereignisprotokoll auswertbar sein.

### CT04 und CT16 · Gleichnamige Schlüssel bei Klasse und Unterklasse gemäß Q198

Im selben Stufeneintrag die beiden Antworten auf `skillProficiency` aus KS4 und KS5 laden. Nur die Antwort der Unterklasse ändern. Nach erneutem Laden steht unter `selections.skillProficiency` weiterhin `core:skill:survival`. Zwei feste Erwerbe mit demselben lokalen Schlüssel unter `acquisitions` und `subclass.acquisitions` behalten getrennte UUIDs und innere Antworten.

### CT06 und CT16 · Unterklassenwahl gemäß Q199

Eine synthetische Figur wählt auf Waldläuferstufe 3 die Unterklasse aus SA6. Danach folgen eine Stufe einer anderen Klasse und Waldläuferstufe 4. Die Auswertung vor Waldläuferstufe 3 kennt noch keine Wahl. Die Zwischenstufe übernimmt die Wahl nicht für die andere Klasse. Auf Waldläuferstufe 4 stammt die Unterklasse weiter aus der einmal gespeicherten Antwort auf Waldläuferstufe 3. Eine von der Unterklasse gewährte Fertigkeitswahl auf Waldläuferstufe 4 steht unter `subclass.selections.skillProficiency` dieser Stufe. Nach erneutem Laden beide Zuordnungen prüfen.

### CT01 und CT16 · Herkunft und Auswahl gemäß Q142 und Q164

Bei Mira müssen die Antworten aus dem Hintergrund und der Attributsverbesserung auf Stufe 4 über API7 direkt als `{"dexterity": 2, "wisdom": 1}` und `{"dexterity": 1, "wisdom": 1}` ankommen. Die Reihenfolge der beiden Attributschlüssel darf das Ergebnis nicht verändern.

Miras Herkunft aus PS-D2 über API7 lesen. OR1 muss die Halbelfin von 2014 und OR2 die Wegfinderin von 2024 referenzieren. Gleichnamige lokale Auswahlschlüssel in synthetischen Spezies- und Hintergrunddaten bleiben getrennt. Für Q106 die Erhöhungen von GES und WE aus OR2 und der Stufenwahl getrennt nachweisen. Die Ergebnisse bleiben GES 16 und WE 15.

### CT16 und CT17 · Zauberfavoriten der Figur gemäß Q224

ZQ8 über `app.characters.data.favoriteSpells` speichern und die Zuordnung zu Moonbeam und dem konkreten Schild über API9 prüfen. Zwei synthetische Datenstände mit identischem Inventar und unterschiedlicher Favoritenliste liefern unterschiedliche Markierungen. Die Revision des Schilds und seine Definition bleiben unverändert. Eine abgeleitete Gewährung benötigt dafür keinen zusätzlichen Erwerbsdatensatz.

### CT10, CT16 und CT17 · Gewährungsschlüssel gemäß Q225

Zwei direkte Moonbeam-Gewährungen desselben Exemplars über API9 laden. Nur `moonbeamFixed` mit SG 17 ist favorisiert. Die Reihenfolge der Gewährungen und die Sprache ändern. Die Markierung bleibt bei der Variante mit festem SG. Zwei alternative Kostenoptionen dieser Gewährung ergeben weiterhin nur einen Favoriten. Bei zwei Erwerben desselben Talents mit identischen lokalen Schlüsseln trennt die jeweilige `acquisitionId` die Markierungen.

### CT10 und CT17 · Verschachtelte Gewährungen gemäß Q226

Zwei Pfade desselben Schilds zum selben Merkmal mit identischem `grantKey` und identischer `spellId` laden. Nur der über `moonBlessing` gewährte Zauber ist favorisiert. Die Reihenfolge der beiden Gewährungen ändern und die Markierung erneut prüfen. Eine direkte Gewährung gemäß Q225 bleibt ohne `featurePath` auflösbar.

**CT10, CT16 und CT17.** Zwei Exemplare und zwei Erwerbe mit identischen lokalen Schlüsseln getrennt auflösen. Einen fehlenden Pfadschritt, eine mehrdeutige Gewährung und eine abweichende Zauber-ID getrennt zurückweisen. Beim späteren Wechsel in CP14c mit entfernter Gewährung bleibt der alte Kontext aktiv.

## Inventar und Notizen

### CT07, CT16 und CT22 · Persönliche Lagerorte gemäß Q220

LO2 und LO3 mit unterschiedlichen IDs und Namen laden. Die Truhe verweist auf LO3, der Beutel auf die Truhe und der Stapel mit 100 GM auf den Beutel. Im Inventar ist die gesamte Zuordnung erkennbar. Zusammen mit 20 mitgeführten GM ergeben sich 120 GM und 0,4 Pfund mitgeführtes Münzgewicht. In einem zweiten Datenstand trägt Mira die Truhe direkt bei sich. Bei unveränderten Behälterverweisen der Inhalte bleibt es bei 120 GM. Das Münzgewicht beträgt nun 2,4 Pfund. Truhe und Beutel zählen mit ihrem Eigengewicht jeweils einmal.

### CT07 und CT16 · Exklusiver Definitionsverweis gemäß Q119

Auf der migrierten Datenbank je ein Exemplar mit GI7 und GI8 laden. Die Datenbank muss zwei gesetzte Spalten, zwei leere Spalten und eine unbekannte Ziel-ID je Herkunft ablehnen. Für einen gültigen Verweis auf eine Identität mit falschem Eintragstyp, eine im Paketstand fehlende Definition und eine Homebrew-Definition aus einem fremden Kontext muss der Backend-Adapter die Auswertung ablehnen.

Zwei Exemplare derselben Definition behalten unterschiedliche Exemplar-IDs und dieselbe `definitionId`. API8 liefert die Definition einmal. Beim Schild aus B2 verweist `definitionId` auf die fertige Homebrew-Definition. Ein Wechsel des Paketstands darf für das Langschwert eine andere Fassung derselben Identität auflösen, ohne den Inventareintrag zu ändern.

### CT14, CT16 und CT17 · Speichergrenzen aus R8

Für R8-IV eine Truhe mit verschachteltem Münzstapel prüfen. Für R8-NO dieselbe Notiz im Fließtext und über gesondert verknüpfte Inhalte auf dieselbe Beziehung verweisen lassen. Genau ein Rückverweis führt zur Notiz. Ein gleichnamiges Ziel mit anderer ID übernimmt ihn nicht.

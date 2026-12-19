# Prüffälle · Kompendium und Eintragsschemas

[Kompendium und Eintragsschemas](README.md) · [Gemeinsame Kriterien CT01–CT23 und Testgrenzen](../character-sheet/testing.md)

Die folgenden Fälle konkretisieren die genannten CT-IDs. Sie gelten ab dem Abschnitt, der die jeweilige Fähigkeit einführt. Für LA-K gilt der Umfang aus [Q135](../compendium/README.md). Über die Paketauflösung hinausgehende Fälle wie die Anzeige eines Zaubers oder die Speicherung der Stufenhistorie folgen mit dem jeweiligen Fachumfang.

## Paketbau und Versionierung

### CT16 · Redaktionelle Inhalte gemäß Q128, Q128.1 und Q129

Den Aufbau mit `2024.json`, `2024.de.md` und `2024.en.md` sowie mit `fire.json` allein und zusätzlich mit `fire.de.md` prüfen. Pro JSON-Eintrag entsteht genau eine stabile ID. Ein geänderter Markdown-Text ändert den Hash seines Eintrags. Das Manifest und die Begleitdateien erzeugen keine eigenen Einträge.

Einen synthetischen Eintrag mit deutschem und englischem Regeltext durch Build, Import und Abruf prüfen. Absätze, Liste, Tabelle, Hervorhebung und internes Verweisziel müssen in der jeweiligen Sprache erhalten bleiben. Die bloße Erwähnung einer Fähigkeit im Text darf sie der Figur nicht verleihen.

Beide Sprachfassungen eines Zaubers unterschiedlich gliedern. Je Sprache muss der gesamte Markdown-Text in genau einer `description` ankommen. Bei Umbenennung der Überschrift „Auf höheren Graden“ ändern sich der Text und der Inhalts-Hash. Die strukturierten Skalierungsdaten und das Ergebnis der Zaubervorschau bleiben gleich.

### CT16 · Inhalts-Hash gemäß Q134.8

Ab Einführung des Builders ein festes Beispiel mit erwartetem SHA-256-Wert prüfen. Umordnen verschachtelter Objektschlüssel, ein neuer Build-Zeitpunkt, ein anderer Paketstand und geänderte Inhalte eines referenzierten Ziels müssen den Hash der Quelle erhalten. Änderungen an Übersetzung, Schema-Version, Ziel-ID oder Reihenfolge verschiedener Arrayelemente müssen ihn jeweils ändern. Bei Rückkehr zu denselben Daten und derselben Schema-Version bleibt der Hash identisch. Erst CP14b prüft zusätzlich die Wiederverwendung einer gespeicherten Fassung.

### CT16 · Manifest und Freigabe gemäß Q134.9

Die lokale Versionsprüfung ab CP14c mit zwei synthetischen Ständen derselben Sammlung prüfen. Reine App-Änderungen lassen die Version unverändert. Eine Übersetzungskorrektur, eine hinzugefügte ID und eine entfernte ID erfordern jeweils eine erhöhte Paketversion zur Freigabe. Ein Entwurfsbuild bleibt möglich. Eine reine Versionserhöhung erzeugt eine Warnung. Ein abweichendes Artefakt mit bereits veröffentlichter Version muss scheitern.

## Quellen und Publikationen

### CT06, CT09 und CT16 · Publikationsverweise gemäß Q202

Ein synthetisches Merkmal und ein Zauber verweisen über `sources[].publicationId` auf dieselbe Publikation mit unterschiedlichen Fundstellen. Beim Wechsel der Anzeigesprache verwenden ME9 und ZD10 den jeweils übersetzten Namen und das Kürzel derselben Publikation. Die Referenzprüfung weist ein Ziel vom Typ `class` zurück. Bei einer für 2024 angepassten Definition mit Quelle aus 2014 bleiben Zielregeledition, gewählte Klasse und Progression unverändert.

### CT06, CT09 und CT16 · Sprachabhängige Fundstellen gemäß Q203

Für den synthetischen Verweis aus Q203 in ME9 und ZD10 auf Deutsch „Klassen“, Seite 42, und auf Englisch „Classes“, Seite 38, prüfen. Bei zwei unterschiedlichen Links jeweils den Link der gewählten Sprachausgabe verwenden. Die Referenzextraktion ergibt einen Verweis auf dieselbe Publikation. Die Angabe ohne Fundstelle aus Q202 bleibt gültig.

### CT06 und CT16 · Redaktionelle Herkunft gemäß Q204

Für die synthetische Anpassung aus Q201 die Beschreibung in beiden Sprachen mit und ohne `adaptation.sourceId` prüfen. Beide Varianten weisen die Anpassung aus. Die Zielprogression gewährt das Merkmal erst auf Klassenstufe 3. Ein geänderter Beschreibungstext beeinflusst weder den Zeitpunkt noch die Anzahl der Gewährungen. Ein Eintrag ohne `adaptation` erhält allein wegen einer älteren Publikation keine Kennzeichnung als Anpassung.

### CT06 und CT16 · Herkunftsreferenzen gemäß Q205

Die Anpassung aus Q204 im Builder mit gültiger Unterklassen-ID und ohne `sourceId` akzeptieren. In getrennten Fällen eine unbekannte ID und die ID der zugehörigen Klasse angeben. Beide Builds müssen scheitern.

Ab CP14c den Wechsel gesondert prüfen. Mit gültigem Build einen Paketwechsel prüfen, bei dem ausschließlich das Original im neuen Regelkontext fehlt. Der Wechsel gelingt, die Anpassung bleibt mit Beschreibung, unveränderter ID der Vorlage und eigener Progression verfügbar. Die Anzeige bietet keinen Link zum Original an. In einem zweiten Fall fehlt die über `classId` benötigte Klasse. Der Wechsel scheitert gemäß RF5.

## Eintragstypen, Parameter und Gewährungen

### CT06 · Zusammengesetzte Merkmale gemäß Q141.9

Der Segen verweist per `featureId` auf die eigenständigen Merkmale MF3 und MF4. Eine zweite Gewährung von MF4 über den Schild bleibt mit eigener Herkunft gültig. Eine direkte Selbstgewährung sowie ein Rückverweis von MF4 auf den Segen per `grantFeature` scheitern an der Zyklusprüfung. Ein rein redaktioneller Rückverweis bleibt zulässig.

### CT06 · Grenzen der Parameterprüfung gemäß Q137

Für die Gewährung einer Fähigkeit (AG2) jeweils genau eine Eingabe verändern. Fehlt die Eintrags-ID, scheitert die Strukturprüfung vor dem Auflösen. Zeigt die ID auf einen Zauber, scheitert die Zieltypprüfung. Ein Textwert für einen numerischen Parameter scheitert nach dem Auflösen am Parameterschema. Eine Fähigkeit ohne variable Angaben bleibt ohne `parameters` gültig.

### CT06 · Verweis auf den Spezialsinn gemäß Q141.3

Bei MF1 muss die Referenzextraktion `senseId` mit Zieltyp `sense` erfassen. Eine fehlende ID, ein Verweis auf einen Zauber oder die Reichweite als Text sind ungültig. Mit gültigem Verweis und 60 Fuß erreicht der Beitrag die Mechanics mit dem Segen als Quelle. Eine zusätzliche Fähigkeitsdefinition ist dafür entbehrlich.

### CT06 · Übergabe an die Mechanics gemäß Q138

Die Gewährungen D1 und D2 verweisen auf dieselbe Dunkelsicht. Den Adapter mit beiden geprüften Gewährungen testen. Er muss 60 Fuß der Spezies und 120 Fuß dem Gegenstand zuordnen. Auch bei umgekehrter Eingabereihenfolge bleiben beide Werte mit der richtigen Quelle verbunden. Der Test endet vor der Berechnung der wirksamen Reichweite.

### CT06 · Gemeinsame Effektgruppen gemäß Q141.11

Ein synthetisches Talent und ein Merkmal mit derselben gültigen Effektgruppe prüfen. Beide ergeben für sich denselben Beitrag mit jeweils eigener Herkunft. Ein Fehler innerhalb der gemeinsamen Effektgruppe muss bei beiden Eintragstypen erkannt werden. Bei `grantFeat` muss `featId` gemäß Q141.10 ein Ziel vom Typ `feat` auflösen. Ein Ziel vom Typ `feature` scheitert trotz gleicher Wirkung an der Typprüfung.

### CT06 und CT16 · Klassenzugehörigkeit der Unterklasse gemäß Q200

Für M04 die ausgehende Beziehung zu `core:class:ranger:2024` prüfen. Über die Gegenrichtung im aktiven Regelkontext muss die Unterklasse genau einmal auffindbar sein. Eine andere installierte Quellfassung, eine Unterklasse eines fremden Homebrew-Kontexts und ein bloßer Ressourcenverweis auf dieselbe Klasse dürfen keine weiteren Treffer erzeugen. Ein fehlender Klassenverweis oder ein Verweis auf einen anderen Eintragstyp scheitert bei der Prüfung der Definition.

### CT06 und CT16 · Redaktionelle Unterklassenvarianten gemäß Q201

Zwei synthetische Varianten einer Unterklasse referenzieren unterschiedliche Klassendefinitionen. Die Variante für 2014 gewährt ein gemeinsames Merkmal auf Klassenstufe 1, die redaktionell angepasste Variante für 2024 auf Klassenstufe 3. Für jede Klasse nur die zugehörige Variante ermitteln. Die Gewährung tritt jeweils genau auf der hinterlegten Stufe ein. Die Quellenangabe der angepassten Variante darf auf die ältere Publikation verweisen.

Ohne die angepasste Variante im aktiven Regelkontext entsteht aus der 2014er Definition kein Treffer für die 2024er Klasse. Bei einer offiziellen Neufassung gemäß Q201-EK7 ausschließlich deren Progression für die Zielklasse auswerten.

### CT06 und CT16 · Schlüssel und Antworten gemäß Q197

Zwei synthetische Gewährungen desselben Merkmals haben die Schlüssel `firstTraining` und `secondTraining`. Beide Erwerbe haben eine eigene UUID und unter `selections.spellcastingAbility` unterschiedliche Antworten. Die Listen der Gewährungen und der inneren Wahlen umsortieren. Die Antworten müssen über `acquisitions.firstTraining` und `acquisitions.secondTraining` unverändert bei ihren Erwerbs-IDs bleiben. Ebenso muss die Auswahl aus SA5 unter einem einzigen Wahlschlüssel bleiben. Ein abgeleitetes passives Merkmal gemäß Q157-PE1 hat einen Schlüssel und erzeugt keinen gespeicherten Erwerb.

Fehlende oder gemäß Q197 doppelte Schlüssel bei der Prüfung der Definition zurückweisen. Denselben Wahlschlüssel bei verschiedenen Erwerbsquellen zulassen. Einen gewählten Erwerb gemäß SA4 ausschließlich unter `selections` erwarten.

**CT06 und CT16 · Gewährungen.** Zwei identische Gewährungsschlüssel in verschiedenen Stufen, Listen oder Effektgruppen desselben Eigentümers bereits beim Build und bei der Validierung eigener Definitionen zurückweisen. Denselben Schlüssel an Klasse und Unterklasse oder in verschiedenen Merkmalen zulassen. Bei Q227 fehlendes Ziel, Mehrdeutigkeit, Selbstverweis und Zyklus einzeln ablehnen.

### CT01 und CT16 · Verteilungsmuster gemäß Q165

Für AV1 bis AV5 die Zahlenlisten aus der Definition mit den gewählten Erhöhungen gemäß Q164 abgleichen. Für AV1 sowohl +2 GES und +1 WE als auch +1 GES und +2 WE sowie je +1 auf alle drei erlaubten Attribute akzeptieren, sofern die Obergrenze eingehalten wird. +3 auf ein einzelnes Attribut, eine Erhöhung auf ein ausgeschlossenes Attribut und eine Überschreitung von `maximum` abweisen. AV4 verlangt zwei verschiedene Attribute.

Für vier zulässige Attribute mit ausreichend niedrigen Ausgangswerten und `allowedDistributions` gleich `[[3, 1], [1, 1, 1, 1]]` die Antworten mit Beträgen `[2, 2]` und `[2, 1, 1]` abweisen. Beide erfüllen das abgeleitete Punktebudget und die Grenzen für Anzahl und Höhe der Boni.

### CT06 und CT16 · Abstammungswahl gemäß Q143

Im synthetischen Fall LN1 bleibt die Spezies-ID bei der Wahl einer anderen Abstammung gleich. Nur das ausgewählte Merkmal liefert die Wirkungen dieser Wahl. LN2 verweist unmittelbar auf einen eigenen Spezieseintrag. Miras Daten (LN5) lassen sich ohne elfische Abstammungswahl von 2024 laden.

### CT01 und CT16 · Kreaturentyp aus der Spezies gemäß Q145

Für Mira den Verweis von der Halbelfin (M01) auf Humanoid (CY9) über API11 auflösen. Das Charakterdokument enthält dafür nur die Spezieszuordnung. In einer zweiten synthetischen Spezies führt der Verweis auf Fey (CY7). Ein Verweis auf einen Spezialsinn anstelle eines Kreaturentyps scheitert an der Zieltypprüfung.

### CT06 · Lokale Ressourcenschlüssel gemäß Q141.7

Zwei verschiedene Gegenstandsdefinitionen dürfen jeweils eine Ressource mit dem Schlüssel `charges` enthalten. Zwei Ressourcen mit diesem Schlüssel innerhalb derselben Definition sind mehrdeutig und scheitern an der Prüfung. Nach dem Umsortieren oder Übersetzen bleibt der Verweis auf die Ressource erhalten. Die Referenzextraktion erzeugt für den lokalen Schlüssel keine Beziehung zu einem Kompendiumseintrag.

### CT06 · Explizite Ressourcenbindung gemäß Q141.8

RB1 und RB2 gewähren dieselbe Mondmagie. Für MF3 müssen zwei und für MF4 eine Einheit aus dem jeweils gebundenen Vorrat erscheinen. Ein zweites Schild muss auf seine eigenen Ladungen verweisen. Die Übersicht enthält keinen weiteren Vorrat namens `energy`. Bei fehlender Bindung oder unbekanntem Schlüssel scheitert die Definitionsprüfung auch dann, wenn eine übergeordnete Quelle zufällig einen Vorrat namens `energy` enthält.

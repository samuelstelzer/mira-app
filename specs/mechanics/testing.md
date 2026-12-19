# Prüffälle · Fachliche Auswertung

[Fachliche Auswertung](README.md) · [Gemeinsame Kriterien CT01–CT23 und Testgrenzen](../character-sheet/testing.md)

Die folgenden Fälle konkretisieren die genannten CT-IDs. Sie gelten ab dem Abschnitt, der die jeweilige Fähigkeit einführt. Die Berechnung erhält feste fachliche Eingaben. Wo ein Fall zusätzlich eine Auflösung oder die Anzeige verlangt, prüft die jeweilige Integration diese Grenze. Eigene Regelsätze, Ersetzungen von Grundregeln und historische Neuvalidierung folgen mit GM3. Abweichende Parameter können schon vorher über feste synthetische Eingaben geprüft werden.

## CT01 und CT19 · Reinheit gemäß FM1–FM3

**CT01** Für beide Pakete eine öffentliche Berechnung mit unveränderlichen synthetischen Eingaben wiederholen. Dazwischen einen anderen Fall auswerten. Werte, Rechenschritte und Herkunft des ersten Falls müssen gleich bleiben. Die Eingaben einschließlich verschachtelter Listen dürfen sich nicht ändern.

**CT19** Gemäß [Review-AR3.6](../../docs/adr/0007-mechanics.md#review-ar36--reinheit-des-regelkerns) die Produktivmodule unabhängig von der Testumgebung typprüfen. Den erlaubten Aufruf aus DG1 gegen die verbotene Gegenrichtung aus DG3 prüfen. Direkte und transitive Framework- und Speicherabhängigkeiten einschließlich Typen abweisen. Zusätzlich je eine Gegenprobe für globale Netzwerk- und Speicherzugriffe, implizite Systemzeit und Zufall vorsehen. Der Typcheck allein erkennt etwa `Date.now()` und `Math.random()` nicht als Regelverstoß.

## Regelauswahl und Progression

### CT03 und CT16 · Auflösung der Grundregeln gemäß Q169

Zwei synthetische Regelkontexte mit demselben Regelsatz prüfen. Nur der zweite ersetzt die Grundregel für Attributsobergrenzen durch eine eigene Definition. Deren `default` und `abilities` gelten vollständig. Ein allein in der ursprünglichen Regel gesetzter Attributwert darf nicht durchgereicht werden. Eine zweite, unveränderte Grundregel muss in beiden Kontexten dieselbe Fassung liefern. Einen Ersatz aus einem fremden Kontext, einen unbekannten Verweis und eine Grundregel für die falsche Mechanik jeweils abweisen.

### CT01 und CT16 · Editionen und Regelsatz gemäß Q171

EK1 und Miras EK3 mit demselben Regelsatz von 2024 in synthetischen Kontexten auswerten. Bei EK1 bleiben die Erschaffungsregeln von 2014 erhalten. Bei EK3 gilt EC1 für die Halbelfin von 2014. Beide Figuren verwenden die allgemeinen Grundregeln des aktiven Regelsatzes. Fehlt die benötigte Spezies von 2014, muss die Auflösung fehlschlagen. Eine verfügbare Fassung von 2024 darf sie nicht automatisch ersetzen. Die Prüfung benötigt keine Kampagnenverwaltung.

### CT02 und CT16 · Allgemeine Grundregeln gemäß Q173 und Q191

Im vollständigen synthetischen Regelkontext die zehn vorgesehenen Grundregeln GR01, GR02 und GR04–GR11 über den aktiven Regelsatz und mögliche Ersetzungen auflösen. Für GR02 mit der Standardprogression Ü1–Ü5 prüfen. Anschließend ausschließlich GR02 durch eine synthetische Progression mit einem anderen Bonus auf Stufe 5 ersetzen. Waldläufer 5 und Waldläufer 3 mit Schurke 2 müssen denselben geänderten Bonus erhalten. Die übrigen neun Grundregeln bleiben unverändert.

### CT02 · Inklusive Stufengrenzen für GR02 gemäß Q174 und Q174.1

Für die Standardprogression die Gesamtstufen 1 bis 20 mit Ü1–Ü5 vergleichen. Jeder Eintrag gilt einschließlich seiner Untergrenze `levelFrom`. Die Bonuswechsel müssen genau auf den Stufen 5, 9, 13 und 17 liegen. Für die Kombination Waldläufer 3 und Schurke 2 gilt bereits der Eintrag ab Stufe 5.

### CT02, CT16 und CT19 · Stufenprogression gemäß Q175

Eine synthetische Figur mit Waldläufer 3 und Schurke 2 erhält aus der Standardprogression für LP1 den Wert +3. Eine synthetische Ressource der Waldläuferklasse (LP3) mit den Einträgen `{"levelFrom": 1, "value": 2}` und `{"levelFrom": 5, "value": 4}` liefert für dieselbe Figur 2. Die jeweilige Mechanik muss die passende Stufe übergeben. Im Schema für Zahlen einen fachfremden Wert ablehnen. Die Paketgrenzen aus Q138 auch für den Progressionstyp prüfen.

### CT02, CT06 und CT16 · Späterer Beginn einer Progression gemäß Q176

Eine synthetische Fähigkeit ab Klassenstufe 3 gewährt eine Ressource mit der Progression `[{"levelFrom": 3, "value": 0}, {"levelFrom": 5, "value": 2}]`. Die Figur besitzt auf Stufe 2 keinen entsprechenden Vorrat. Auf Stufe 3 und 4 ist er mit Kapazität 0 vorhanden, auf Stufe 5 mit Kapazität 2. Die direkte Auswertung der Progression für Stufe 2 ergibt `undefined`. Bei GR02 eine Definition mit erster Grenze 3 sowohl im Kompendium als auch für Homebrew abweisen.

### CT02 und CT16 · Prüfung der Progression gemäß Q177

Für Kompendium und Homebrew jeweils leere Listen, Stufengrenzen von 0, −1 oder 1,5, doppelte Grenzen, die Reihenfolge 5 vor 1 sowie einen Wert des falschen Typs einzeln abweisen. Mit dem allgemeinen Zahlenschema die Folge `[{"levelFrom": 1, "value": 3}, {"levelFrom": 5, "value": 2}, {"levelFrom": 21, "value": 2}]` zulassen. Damit sind ein sinkender Wert, ein gleichbleibender Wert und die fehlende allgemeine Stufenobergrenze abgedeckt. Die konkrete Regel prüft zusätzlich ihren eigenen Stufenbereich und bei GR02 die Vorgabe LP9.

## Herkunft, Attribute und Grundwerte

### CT01, CT09 und CT16 · Erschaffungsregeln gemäß Q151

Für Mira muss `"2024"` aus PS-D2 über API7 ankommen. Trotz der Halbelfin von 2014 bleiben GES 16, WE 15 und CHA 8 gemäß Q106 erhalten. Die Dunkelsicht bleibt wirksam. Die Wegfinderin gewährt ihr Talent genau einmal. Für ein synthetisches Paar älterer Herkunftseinträge mit Hintergrund ohne Talent beide Werte von `creationRules` prüfen. Bei `"2014"` gelten die Attributserhöhungen der Spezies, bei `"2024"` die gewählten Erhöhungen aus EC2 und das gewählte Talent aus EC3. MC1 und MC2 müssen bei sonst gleichen Klassendaten unabhängig von `creationRules` ihre jeweiligen Zauberplatzwerte behalten.

### CT01 und CT09 · Editionskombinationen der Herkunft gemäß Q152

Die Herkunftsprüfung anhand der [Matrix EK1–EK8](../character-sheet/character-basics.md) testen. EK1–EK5 sind unterstützt, EK6–EK8 liegen außerhalb des unterstützten Bereichs. In EK1 und EK2 jeweils eine der beiden Definitionen durch eine editionsunabhängige Variante ersetzen. Die Kombination bleibt zulässig. Mit EK3 Miras Werte gemäß Q106 prüfen. Eine Klasse von 2024 darf bei EK1 die Herkunftsprüfung nicht beeinflussen.

### CT01 und CT07 · Hintergrund und aktueller Besitz gemäß Q144

Ein synthetischer Hintergrund enthält als Startoption einen Kurzbogen und 3 GM. Die Figur hat diese Option gewählt, besitzt inzwischen nur noch 1 GM und keinen Bogen. Auch nach erneutem Laden und Neuberechnen ergibt sich ein Vermögen von 1 GM. Der Bogen erscheint weder im Inventar noch in der Traglast. Die gewählten Attributsboni des Hintergrunds bleiben genau einmal wirksam. Der Prüffall setzt den aktuellen Bestand voraus und benötigt keinen Erschaffungs- oder Verkaufsvorgang.

### CT03 · Erwerbskontext und aktueller Attributswert gemäß Q166

In F01 die aktuellen Beiträge VA4–VA5 für eine gültige Wahl prüfen. Ab GM3 zusätzlich die Zulässigkeit der Wahl und die Gegenproben aus Q166–Q168 prüfen. Die Berechnung der aktuellen Obergrenze gemäß Q168.1 bleibt Teil von F01.

VA1–VA5 mit angelegtem und abgelegtem Schild prüfen. Bei KON 18 ist die Wahl von +2 in beiden Fällen gültig. Mit Schild ergeben die Beiträge 22 vor AR5 und 20 danach. Ohne Schild ergeben sie 20. Die Detailansicht weist mit Schild dessen vollen Beitrag und die Begrenzung aus. Ein Gegenstand mit unverändertem Bonus darf die gespeicherte Wahl beim An- oder Ablegen nicht verändern.

Gegenprobe mit dauerhafter KON 19 und `maximum` 20. Die Wahl von +2 überschreitet mit 21 die Grenze. Eine Begrenzung des Anzeigewerts auf 20 darf diese Wahl nicht gültig machen. In einem weiteren Fall steigt die dauerhafte KON erst nach der zulässigen Wahl von 18 auf 20 durch einen späteren Bonus weiter an. Die frühere Wahl bleibt gültig.

### CT03 und CT16 · Feste und dynamische Wahlgrenzen gemäß Q167 und Q168

Für dieselbe Wahl bei KON 20 und bereits dauerhaft auf 22 erhöhter KON-Grenze muss +2 mit `maximum: 20` scheitern und ohne `maximum` zulässig sein. Beide Definitionen müssen die Strukturprüfung bestehen. Die dynamische Prüfung muss +2 abweisen, wenn die Erhöhung der Grenze nur von Ausrüstung stammt, erst nach der Wahl hinzukommt oder ausschließlich für ein anderes Attribut gilt.

Bei regulärer Grenze 20 und KON 20 ist +1 mit `maximum: 30` zulässig, ohne Angabe dagegen unzulässig. Mit unterschiedlichen dauerhaften Grenzen für KON und WE beide Zahlen einzeln für dieselbe Wahl auflösen. Das Schema weist Zeichenketten als Wert von `maximum` ab. Die persistierte Antwort enthält nur die gewählte Verteilung gemäß Q164.

### CT03 und CT16 · Berechnete Attributsobergrenzen gemäß Q168.1

Mit der Grundregel `{"default": 20}` für alle sechs Attribute 20 ermitteln. Im alternativen synthetischen Kontext mit `{"default": 22, "abilities": {"intelligence": 16}}` nur für Intelligenz 16 und sonst 22 ermitteln. Die Eingaben der Figur bleiben unverändert. MX11–MX13 mit und ohne Schild prüfen. Die dynamische Wahlgrenze bleibt nach MX12 bei 22, die aktuell wirksame Grenze beträgt je nach Ausrüstung 22 oder 24. Eine Erhöhung der Grenze allein erhöht keinen darunterliegenden Attributswert.

### CT03 · Dauerhaft erworbener Wert gemäß Q172

Für KA1–KA4 mit dauerhafter KON 20 und allgemeiner Grenze 20 beginnen. Eine zulässige Erhöhung von +1 mit `maximum: 30` ergibt KW1 = 21. Mit den jeweiligen Schildbeiträgen die Zwischenwerte, KW2, KW3 und die Endwerte 21, 21, 22 und 23 prüfen. Nach dem Ablegen gilt jeweils KA1. Eine spätere Wahl von +1 ohne eigenes Maximum muss in allen vier Fällen gegen die dauerhafte Grenze 20 geprüft und abgewiesen werden. Eine unzulässige Wahl aus Q166 darf KW1 nicht anheben.

### CT02 und CT03 · Ursprünglicher TP-Mindestzuwachs gemäß Q178

Für HP1–HP3 mit Startwürfel W10, zweitem Wurf 1 und KON 8 zunächst 10 maximale TP prüfen. Nach Erhöhung auf KON 10 müssen sich 12 statt 11 TP ergeben. Eine erneute Berechnung mit unveränderten Daten liefert wieder 12. Gegenprobe mit zweitem Wurf 2 und ursprünglich KON 8 ergibt dieselben 10 und 12 TP, diesmal ohne Ausgleich. Die Referenzwerte ML1–ML5 und AM6 bleiben erhalten.

### CT02 und CT03 · Ausrüstung beim Aufstieg gemäß Q179

Für HK1–HK5 den Aufstieg mit und ohne angelegten Schild vergleichen. Beide Fälle ergeben denselben Ausgleich von 1. Anschließend bei identischem aktuellem Ausrüstungszustand für beide Figuren HK6–HK8 mit 12, 10 und 12 maximalen TP prüfen. Der gespeicherte Wurf bleibt 1.

### CT02, CT03 und CT16 · Grundregel für Trefferpunkte gemäß Q182

GR04 aus dem Regelsatz auflösen und die Standardwerte ML1–ML5 prüfen. Für einen synthetischen Regelkontext GR04 mit `ability: "strength"`, `firstLevel: "hitDieMaximum"` und `gainMinimum: 3` ersetzen. Mit W10, ST 12 und KON 14 ergeben sich 11 TP auf der ersten Charakterstufe. Bei Wurf 1 auf Stufe 2 ergibt der dauerhafte ST-Modifikator +1 einen Ausgleich von 1 und damit insgesamt 14 TP. Der Test verwendet einen eigenen Stufenverlauf mit dieser Regel ab der Erschaffung. Für `firstLevel` einen fehlenden oder unbekannten Wert abweisen.

### CT01, CT08 und CT16 · Gemeinsame RK-Formel gemäß Q183

Bei GES-Modifikator +3 und WE-Modifikator +2 ergeben AF1–AF5 vor weiteren Effekten 13, 15, 16, 18 und 17. AF3 ergibt mit GES-Modifikator −1 den Wert 13. AF4 bleibt mit leerer Liste bei 18. Bei AF2 ergibt Miras magischer Rüstungsbonus +1 die RK 16. Der aktive Schildbonus +2 aus IS2 erhöht sie im kombinierten Prüffall auf 18. Beide Boni erscheinen jeweils einmal mit ihrer Quelle. Ein Wechsel der Formel für Figuren ohne Rüstung von AF1 auf AF5 lässt Miras RK mit angelegter Rüstung unverändert.

### CT01 und CT08 · Zulässige RK-Formel gemäß Q184

Bei GES-Modifikator +3 und WE-Modifikator +2 ergibt AF5 ohne Rüstung die RK 17. Mit angelegtem beschlagenem Leder +1 gilt trotz der höheren ungerüsteten RK nur AF2 mit dem magischen Bonus, zusammen RK 16. Ein zusätzlich aktiver Schildbonus von +2 erhöht das Ergebnis auf 18. Die Details müssen den Schildbonus genau einmal ausweisen. RF-B und RF-C bleiben Beispiele für den späteren Ausbau.

### CT01 · Initiative gemäß Q185

Für eine synthetische Figur mit GES-Modifikator +3 und WE-Modifikator +2 ergibt GR06 zunächst +3. Ein permanenter Effekt von +1 erhöht die Initiative auf +4. Nach Ersatz von GR06 durch eine Regel mit `ability: "wisdom"` ergibt dieselbe Figur +3 aus WE +2 und dem unveränderten Effekt +1. Die Detailansicht weist beide Beiträge mit Herkunft aus.

### CT04 und CT16 · Fertigkeitsreferenz und passive Wahrnehmung gemäß Q188

Der Builder erzeugt aus `core/skill/perception.json` den Eintrag `core:skill:perception` mit `data.ability = "wisdom"`. GR09 verweist mit `skillId` auf diesen Eintrag. Ein Verweis auf einen Spezialsinn muss bei der Referenzprüfung scheitern.

Bei WE-Modifikator +2, Übungsbonus +3 und einfacher Übung ergibt sich ein Wahrnehmungsbonus von +5 und damit eine passive Wahrnehmung von 15. Ein permanenter Fertigkeitsbonus von +1 erhöht die Werte auf +6 und 16. NAV1 und NAV2 zeigen beide 16.

## Merkmale, Beiträge und Aktivierung

### CT06 · Ersetzung von Merkmalsgewährungen gemäß Q227

Q227-FM1 bleibt wirksam, solange Q227-FM2 nur zur Wahl steht. Bei gewähltem Q227-FM2 zählen ausschließlich dessen Beiträge aus dieser Wahl. Die ersetzte Gewährung erfüllt keine Voraussetzung mehr. Die Details zeigen den Übergang von Q227-FM1 zu Q227-FM2. Eine weitere unabhängige Gewährung von Waldläuferwissen bleibt wirksam und kann weiterhin eine Voraussetzung für dieses Merkmal erfüllen.

### CT01, CT06, CT08 und CT16 · Typisierte Modifikatoren gemäß Q228

Für MOD1 und MOD3 denselben Zieltyp mit unterschiedlichen Attributen und Operationen prüfen. Eine Änderung der Obergrenze gemäß MT2 verändert den Basiswert nicht. MOD2 ergibt in D9 insgesamt 150 Fuß und gewährt in D10 keine Dunkelsicht. MOD4 betrifft nur den referenzierten Zauber. EF1–EF4 behalten ihre Herkunft und Aktivierungsbedingungen. Das Schema weist `minimum` auf `senseRange` und einen fehlenden `senseId` zurück. Die Referenzprüfung erkennt ein falsches Ziel für `spellId`. Die Zuordnung der unterstützten Varianten zu den Mechanics-Eingaben gemäß Q138 prüfen.

### CT05, CT06 und CT11 · Schutzwirkungen und Würfelbedingungen gemäß Q229

NAV6 zeigt RI1–RI4 mit Herkunft und genauer Einschränkung. Bei RI4 bleibt die Einschränkung auf magischen Schlaf in beiden Sprachen erhalten. RI5 erscheint bei den Rettungswürfen, ohne einen pauschalen Attributbonus zu erzeugen. Für RI6 zwei Ausrüstungsstände vergleichen. Nur mit angelegter Rüstung zeigt Heimlichkeit einen aktiven Nachteil. Bei RI7 bleiben Bedingung, Quelle und unveränderter Zahlenwert einschließlich passiver Wahrnehmung erkennbar. Ein situativer Vorteil auf einen einzelnen Angriff erscheint gemäß AS12 nur dort und verändert keinen Angriffsbonus.

### CT06 · Wirksame Dunkelsicht gemäß Q139

In `creature-mechanics` die Fälle D4–D6 prüfen. Bei drei aktiven Quellen ergeben sich 120 Fuß. Nach Ablegen des Gegenstands bleiben 90 Fuß, nach Wegfall des Klassenmerkmals 60 Fuß. Die Reihenfolge der Beiträge darf das Ergebnis nicht verändern. Auch die jeweils kleineren aktiven Reichweiten bleiben samt Herkunft nachvollziehbar.

### CT06 · Bonus auf bestehende Dunkelsicht gemäß Q140

Für D8 und D9 den Bonus des Rings D7 genau einmal auf die größte aktive feste Reichweite anwenden. Erwartet werden 90 beziehungsweise 150 Fuß mit getrennter Herkunft für Reichweite und Bonus. In D10 bleibt der Ring aktiv, während die letzte gewährende Quelle entfällt. Das Ergebnis muss dann „keine Dunkelsicht“ sein.

### CT08 · Mitführen und Einstimmung gemäß Q221

Den eingestimmten Schild aus B2 im Rucksack belassen und nur dessen Standort variieren. Trägt Mira den Rucksack (IS3), gewährt EF3 Moonbeam. Steht der Rucksack im Familienanwesen (IS5), weist die Berechnung EF3 mit der fehlenden Voraussetzung `carried` als inaktiv aus. In beiden Fällen bleibt ein Einstimmungsplatz belegt. Eine zweite verfügbare Zauberquelle für Moonbeam bleibt aktiv. Als Gegenprobe bleibt eine Gruppe mit ausschließlich `attuned` auch in IS5 aktiv.

### CT06 · Zwei Gewährungen desselben Merkmals gemäß Q141.5

FG1 und FG2 verweisen auf eine einzige Definition von MF4. Für beide zeigt die Detailansicht die Reaktion. Beim Segen stehen ausschließlich 2 Mondpunkte, beim Schild ausschließlich 1 Schildladung. Auch bei umgekehrter Reihenfolge der Quellen bleiben beide Zuordnungen erhalten. Die Anzeige verändert keinen Vorrat.

### CT06 und CT09 · Ressourcenreferenzen gemäß Q141.6

Für RS1 zwei Exemplare der Schilddefinition aus FG2 mit demselben lokalen Schlüssel prüfen. Jede Gewährung verweist auf die Ladungen ihres eigenen Exemplars. Für RS2 verwenden FK1–FK3 im Prüffall denselben Klassenvorrat. Die Übersicht zeigt ihn einmal mit fünf Punkten. Für RS3 teilen sich zwei Klassen den Vorrat für Grad 2. Paktmagie desselben Grads bleibt separat. Bei der Referenzextraktion der drei Varianten entsteht nur für `classId` eine Beziehung zu einem Kompendiumseintrag.

## Traglast, Einstimmung und Vermögen

### CT07 und CT12 · Größenkategorie und Traglast gemäß Q147

Bei Stärke 12 ergeben SZ1–SZ6 in dieser Reihenfolge 90, 180, 180, 360, 720 und 1440 Pfund Standardtraglast. Mira behält ohne persönliche Körpermaße SZ3 und 180 Pfund. Bei einer synthetischen Spezies mit Wahl zwischen SZ2 und SZ3 zeigt PR3 die gewählte Kategorie, obwohl die Traglast gleich bleibt. Die Speziesdaten und die Mechanics müssen dieselben sechs Werte unterstützen.

### CT07 · Direkte Traglastfaktoren gemäß Q186

Bei Stärke 12 und Größenkategorie SZ3 beträgt die Traglast 180 Pfund. Eine vollständige Homebrew-Grundregel mit geändertem Faktor 20 für SZ3 ergibt 240 Pfund. Für SZ2 bleibt es bei 180 Pfund. Das mitgeführte Gewicht bleibt in allen drei Fällen gleich.

### CT08 · Grundkapazität und Belegung gemäß Q187

Für ES1–ES3 aus Q24 die vier Kombinationen AT1–AT4 prüfen. Das Inventar zeigt der Reihe nach „2 von 3“, „2 von 4“, „2 von 5“ und „2 von 6“. In allen vier Fällen verweisen die beiden belegten Plätze auf ES1 und ES2.

### CT07 und CT16 · Münzdefinitionen und Währungsregel gemäß Q189

Für WÄ1–WÄ5 die fünf Verweise aus GR10 auf stapelbare Gegenstandsdefinitionen der Kategorie `coin` auflösen. Drei mitgeführte Stapel mit 2 GM, 3 SM und 5 KM ergeben 235 kleinste Einheiten, angezeigt als 2,35 GM. Die zehn Münzen wiegen 0,2 Pfund. Die drei Mengen bleiben unverändert.

Mit denselben Stapeln in einem synthetischen Regelkontext den Silberwert auf 20 und `coinsPerPound` auf 40 setzen. Alle anderen Werte bleiben gleich. Das Ergebnis beträgt 2,65 GM und 0,25 Pfund. Die Gegenstandsdefinitionen bleiben unverändert.

### CT07 und CT16 · Vermögensanzeige gemäß Q190

Für die drei Stapel aus Q189 mit Standardwerten nur `displayItemId` von Gold auf Silber ändern. Für dieselben 235 kleinsten Einheiten wechselt die Anzeige von 2,35 GM auf 23,5 SM. Auf Englisch lautet sie 23.5 SP. Die Mengen und die Münzlast von 0,2 Pfund bleiben gleich. Die Regelprüfung weist eine Anzeige-ID zurück, die in `denominations` fehlt oder mehrfach vorkommt.

### CT07 und CT12 · Abweichende persönliche Maße gemäß Q150

Im synthetischen Prüffall bei unveränderter Spezies und Stärke 12 die Körpermaße außerhalb der in der Speziesbeschreibung genannten Richtwerte setzen. Der Bogen zeigt die angegebenen Maße unverändert an. Größenkategorie SZ3 und Traglast 180 Pfund bleiben erhalten.

## Zauberplätze, Kosten und Angriffe

### CT09 und CT16 · Austausch der gemeinsamen Zauberplatztabelle gemäß Q191

Zunächst MC1 und MC2 mit der Standardregel prüfen. In einer synthetischen Variante von GR11 nur für Zauberwirkerstufe 3 die Anzahl der Plätze des zweiten Grades von 2 auf 3 erhöhen. MC1 behält auf Zauberwirkerstufe 2 seine drei Plätze des ersten Grades. MC2 bleibt auf Zauberwirkerstufe 3 und erhält vier Plätze des ersten und drei des zweiten Grades. Die Beiträge der Klassen bleiben in beiden Fällen unverändert.

### CT09 und CT16 · Klassenbeiträge gemäß Q192 und Q192.1

Für MC8 die Parameter aus `parameters.casterLevelContribution` der Gewährung gemäß Q195 über den Adapter an die Mechanics übergeben. Auf Klassenstufe 3 muss der Waldläufer den Beitrag 2 zu MC2 liefern.

Für MC6–MC9 auf Klassenstufe 5 die Beiträge 5, 2, 3 und 1 prüfen. Auf Stufe 4 liefern MC7 und MC8 jeweils 2. Zwei synthetische Quellen mit den Parametern von MC7 und MC9 auf je Stufe 5 ergeben zusammen 2 + 1 = 3. Wer erst die Summe abrundet, erhielte fälschlich 4. Die Schemaprüfung weist 0, negative Zahlen und Brüche als Divisor sowie andere Rundungsarten als `"up"` und `"down"` zurück.

### CT09 und CT16 · Zauberplätze nach Grad gemäß Q193

Für MC1 auf Zauberwirkerstufe 2 liefert GR11 drei Plätze auf Grad 1 und keine auf Grad 2. MC2 auf Zauberwirkerstufe 3 erhält vier Plätze auf Grad 1 und zwei auf Grad 2. Auf Zauberwirkerstufe 5 ergeben sich für die Grade 1, 2 und 3 die Kapazitäten 4, 3 und 2. Bei einer synthetischen Folgezeile mit `{"1": 4, "3": 2}` bleibt Grad 2 ohne Plätze und Grad 3 behält zwei Plätze.

### CT09 und CT16 · Tabellenwahl gemäß Q194

Für MC10–MC13 die gewählte Quelle und die maßgebliche Stufe prüfen. Mit Waldläufer 2024 in MC12 ergibt sich aus 2 + 2 die gemeinsame Zauberwirkerstufe 4. In einer synthetischen Variante ausschließlich die Zeile für Stufe 4 von GR11 ändern. Nur MC12 übernimmt die Änderung. MC11 verwendet weiterhin die Waldläufertabelle für Stufe 3. In MC13 bleiben die regulären Plätze und die Paktmagie getrennt. Für alle Fälle zählt jede Kapazität einmal.

### CT09 und CT16 · Gewährung von Zauberwirken gemäß Q195

Für das Beispiel aus Q194 bestimmt der referenzierte Merkmalseintrag das Parameterschema. Die Mechanics erhalten Weisheit, die Zauberplatztabelle und den Beitrag aus MC8 aus derselben Gewährung. Ein einzelner Zauber aus einem Talent ändert die Tabellenwahl in MC11 nicht.

Für eine synthetische Variante von MC11 gewährt die Unterklasse des Schurken auf Klassenstufe 3 Zauberwirken gemäß MC9. Auf Schurkenstufe 2 gilt allein die Waldläufertabelle. Auf Schurkenstufe 3 gilt für Waldläufer 3 (2024) und Schurke 3 die gemeinsame Tabelle GR11 mit Zauberwirkerstufe 2 + 1 = 3. Die Herkunft verweist auf die Unterklasse, ihr Beitrag zählt einmal.

### CT06 und CT09 · Kumulative Klassenmerkmale gemäß Q196

Eine synthetische Klasse gewährt auf Klassenstufe 1 Zauberwirken gemäß Q195 und auf Klassenstufe 2 ein passives Merkmal. Die Figur nimmt als zweite Charakterstufe eine Stufe einer anderen Klasse ohne Zauberwirken. Das passive Merkmal erscheint erst mit der dritten Charakterstufe, wenn die erste Klasse Stufe 2 erreicht. Zauberwirken bleibt genau einmal erhalten. Die beiden Zeilen mit je zwei Plätzen aus Q194 ergeben auf Klassenstufe 2 weiterhin zwei Plätze des ersten Grades.

### CT09 und CT10 · Gradgrenzen und Kosten gemäß Q232

ZK1 und ZK2 für Grad 3 bis 6 vergleichen. Bei ZK1 fehlt für Grad 6 die Kapazität. Bei ZK2 verbietet die Grenze von drei Ladungen je Einsatz diesen Grad auch mit sieben Ladungen und einem zusätzlich verfügbaren Klassenplatz Grad 6. Grad 3, 4 und 5 kosten beim Stab eine, zwei und drei Ladungen bei unverändertem SG 15. ZK3 und ZK4 als Alternativen derselben Gewährung anzeigen. Wechsel zwischen Grad, Quelle und Kostenoption verändert keinen Vorrat. Bei WK10 bleiben sechs regulär vorbereitete Zauber, ein zusätzlicher dauerhaft vorbereiteter Zauber und drei freie Anwendungen getrennt.

### CT09–CT11 · Gemeinsame Verfügbarkeit gemäß Q33-V

| ID | Isolierter Fall | Erwartung im Filter von B10 und in B08 |
|---|---|---|
| ZV-T1 | Vorbereiteter Angriffszauber, aktive Quelle, einzige Option kostet eine Anwendung, Kapazität null | In beiden ausgeschlossen. Ungefiltert sichtbar. |
| ZV-T2 | Stattdessen eine weitere zulässige Option mit einem verfügbaren Platz | In beiden enthalten, auch bei Vorschau eines verbotenen höheren Grades. |
| ZV-T3 | Kombinierte Kosten 2 + 2 aus demselben Vorrat mit Maximum 3 | In beiden ausgeschlossen. Bei zwei unabhängigen Vorräten mit je 2 Einheiten in beiden enthalten. |
| ZV-T4 | Aktiver bekannter Zaubertrick mit KO6 ohne Angriffswurf | Im Filter enthalten. In B08 nur mit Favorit genau dieser Gewährung. |
| ZV-T5 | Zwei Quellen desselben Zaubers mit Angriffswurf. In einem Fall ist nur eine vorbereitet, im anderen nur eine aktiv. | Jeweils nur die passende Gewährung. Ein Favorit der anderen ändert daran nichts. |
| ZV-T6 | Ausreichende Kapazität, aber kein über diese Gewährung erlaubter Grad mit zulässiger Option | In beiden ausgeschlossen. Keine Übernahme einer Option von einer anderen Quelle. |

### CT10 und CT11 · Häufigkeit gemäß Q233

Für SB1–SB3 die Anzahl der Angriffe von drei auf vier erhöhen. Die Vorschau und die Angriffsdetails zeigen bei SB1 viermal 2W6 + 2, bei SB2 viermal 2W6 und einmal +2 für die gesamte Anwendung und bei SB3 viermal 2W6 sowie einen separaten Hinweis. Weder der Gradwechsel noch der Aufruf der Angriffsdetails verbraucht eine Anwendung.

### CT10 und CT11 · Angriff, Schaden und Waffenmeisterschaft gemäß Q230–Q231

Mit ST 12, GES 16 und Waffenübung +3 ergibt Q230-AF6 einen Angriff mit +4 und 1W8 + 1 Schaden. AF7 liefert WA1 und WA2. AF11 ergibt +5 auf den Angriff, 1W8 + 2 Hiebschaden und 1W6 Feuerschaden, auch nach Vertauschen der Schadenskomponenten. Bei AF8 den Zauberangriffsbonus aus ZR4 unverändert übernehmen. AF9 verwendet ZR5 ohne zusätzlichen Angriffswurf. Beide Schadensformeln bleiben ohne pauschalen Attributsbonus.

Bei AF10 zwei getrennte Angriffe mit je 1W10 prüfen. Im zweiten Beispiel aus WK18 drei bzw. vier Angriffe mit je 2W6 bei Grad 2 bzw. 3 prüfen. Ein zusätzlicher Waffenangriff pro Angriffsaktion ändert beide Zauber nicht.

Zwei Figurenstände mit derselben Waffenübung und unterschiedlicher Meisterschaftswahl prüfen. Der Angriffsbonus bleibt gleich. Nur bei passender Wahl zeigen die Angriffe beider Langschwerter IV4 und IV5 jeweils die nutzbare Meisterschaft mit Beschreibung und Herkunft. Eine andere Waffenart erhält diese Meisterschaft nicht.

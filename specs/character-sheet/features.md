# SP05 · Merkmale und Fähigkeiten

Die Spielerin erkennt, welche Fähigkeiten ein Merkmal gewährt, welche Kosten sie haben und welche Kapazitäten sie gemeinsam nutzen.

[Gesamtumfang und Stories](README.md) · LA5, LA8 · F01-US04, F01-US07 · [Prüfplan CT06, CT09](testing.md)

[Ressourcen und Zauberplätze](../domains/resources.md) beschreiben die Vorräte, Bindungen und Kosten.

## Darstellung

NAV6 bündelt die Herkunft und passiven Wirkungen. NAV3 macht aktive Fähigkeiten und Ressourcen zugänglich. NAV4 verwendet dieselben Zauberplatzkapazitäten. Eine Kostenoption beschreibt eine mögliche Nutzung. Die Auswahl einer Vorschau löst keine Abbuchung aus. Die [Zaubervorschau](../domains/spells.md) ist unabhängig von einem laufenden Spielstand.

## Q45 · B07 – Merkmale und Talente

NAV6 zeigt Talente (ME5) gemeinsam mit Merkmalen an. Im Kompendium verwenden Talente den Typ `feat` und Merkmale den Typ `feature`. Beide nutzen gemeinsame fachliche Bestandteile gemäß [Q141.10–Q141.11](../domains/compendium.md). Gewährt ein Talent unmittelbar eine Wirkung, bleibt das Talent als Quelle erkennbar.

| ID | Kategorie | Beispiel |
|---|---|---|
| ME1 | Speziesmerkmale | Dunkelsicht |
| ME2 | Klassenmerkmale | Kampfstil |
| ME3 | Unterklassenmerkmale | Fähigkeiten der Jägerin |
| ME4 | Hintergrundmerkmale | Besondere Kenntnisse |
| ME5 | Talente | Wachsam |
| ME6 | Gegenstandsmerkmale | Magische Eigenschaften |
| ME7 | Individuelle Merkmale | Segen, Flüche, eigene Fähigkeiten |

Für alle sieben Kategorien gelten die folgenden Angaben.

- **ME8** Name, Kurzbeschreibung und vollständige Beschreibung.
- **ME9** Herkunft, Edition und Regelreferenz mit Publikation und sprachabhängiger Fundstelle gemäß Q202–Q203.
- **ME10** Stufe, auf der das Merkmal erworben wurde.
- **ME11** Passive Wirkungen und aktive Fähigkeiten können im selben Merkmal vorkommen. Die Aktivierungsart wird je Fähigkeit festgelegt (Q46).
- **ME12** Verknüpfte Boni, Kenntnisse und zusätzliche Bewegungsarten.
- **ME13** Verknüpfte Angriffe, Zauber und Ressourcen.
- **ME14** Getroffene Auswahlentscheidungen, beispielsweise die gewählte Variante eines Kampfstils.

Die Zuordnungen werden explizit hinterlegt. Eine automatische Auswertung beliebiger Regeltexte bleibt gemäß R06 ausgeschlossen.

Bei einer gewählten Ersetzung gemäß [Q227](../domains/compendium.md) zeigen die Merkmalsdetails, welche Gewährung aus welcher Quelle ersetzt wurde. Im Prüffall Q227-FM2 ist der Bonus auf Wahrnehmung wirksam. Der Überlebensbonus aus Q227-FM1 entfällt für diese Quelle.

## Q229 · Schutzwirkungen, Vorteil und Nachteil

F01 erfasst Schutzwirkungen, Vorteile und Nachteile als eigenständige Effekte in den Gruppen aus Q97. Die folgenden synthetischen Fälle bestimmen den Umfang der lesenden Darstellung.

| ID | Wirkung | Bedingung oder Eingrenzung |
|---|---|---|
| RI1 | Resistenz gegen Feuerschaden | Immer |
| RI2 | Immunität gegen Giftschaden | Immer |
| RI3 | Verwundbarkeit gegenüber Kälteschaden | Immer |
| RI4 | Immunität gegen magischen Schlaf | Nur magisch verursachter Schlaf |
| RI5 | Vorteil auf Rettungswürfe | Gegen Bezauberung |
| RI6 | Nachteil auf Heimlichkeit | Die betreffende Rüstung ist angelegt |
| RI7 | Vorteil auf Wahrnehmung | Nur bei Proben über den Geruchssinn |

- **RI8** NAV6 fasst Resistenzen, Immunitäten und Verwundbarkeiten mit ihrer jeweiligen Herkunft zusammen. Eine Einschränkung wie „magisch“ bleibt schon in der Bezeichnung erkennbar.
- **RI9** NAV2 zeigt Vorteile und Nachteile bei den betroffenen Rettungswürfen und Fertigkeitsproben, NAV3 bei den betroffenen Angriffen. Betrifft eine Wirkung mehrere Rettungswürfe unabhängig vom Attribut, ist sie beim gemeinsamen Abschnitt sichtbar.
- **RI10** Situative Wirkungen nennen die Bedingung und die Quelle. Bei RI7 bleibt der Hinweis auf den Geruchssinn erhalten. Der normale Fertigkeitsbonus und der darauf beruhende passive Wert bleiben unverändert.
- **RI11** Die Mechanics prüfen bekannte Voraussetzungen. Bei RI6 erscheint der Nachteil nur bei angelegter Rüstung als aktiv. Die Details erklären die Voraussetzung auch beim abgelegten Gegenstand gemäß BR5.
- **RI12** Die Prüfung der konkreten Spielsituation, das Auflösen eines Wurfs und die Verarbeitung eingehenden Schadens bleiben außerhalb von F01.

Eine aktive Quelle kann einen situativen Hinweis liefern. Bei RI5 kennt der Charakterbogen die gewährende Quelle. Ob der aktuelle Rettungswurf eine Bezauberung betrifft, entscheidet die Spielgruppe.

## Q46 · B07 – Merkmale mit mehreren Fähigkeiten

**Merkmal**

Ein Merkmal beschreibt eine eigene Wirkung, gewährt weitere Merkmale oder kombiniert beides.

**Fähigkeit**

Die Spielansicht bezeichnet eine nutzbare Handlung oder passive Wirkung als Fähigkeit. Die Aktivierungsart gehört zum Merkmal und die Kosten gehören zur jeweiligen Gewährung.

- **MF5** Ein Merkmal kann weitere Merkmale und Wirkungen unter einer gemeinsamen Herkunft bündeln.
- **MF6** Jede Fähigkeit besitzt eine eigene Aktivierungsart.
- **MF7** Passive Wirkungen können unmittelbar mit berechneten Charakterwerten verknüpft sein.
- **MF8** Jede Gewährung einer aktiven Fähigkeit kann eigene Kostenoptionen und zugehörige Ressourcen festlegen (Q141.5).
- **MF9** Das Merkmal bleibt die gemeinsame Herkunft aller durch dieses Merkmal gewährten Fähigkeiten.

Synthetischer Prüffall „Segen des Mondlichts“ mit MF1 Dunkelsicht 60 Fuß (passiv), MF2 +1 auf Wahrnehmung (passiv), MF3 Mondlicht beschwören (Aktion) und MF4 Schutz des Mondes (Reaktion).

Gemäß Q141.3 verweist MF1 auf den Spezialsinn Dunkelsicht. MF2 bleibt als einfacher Modifikator im Merkmal eingebettet. MF3 und MF4 sind eigenständige Merkmale gemäß Q130 und Q141.9. Alle vier Beiträge lassen sich auf den Segen zurückführen.

Der Segen gewährt MF1 über die [Referenz `senseId` gemäß Q141.3](../domains/compendium.md). Die Reichweite von 60 Fuß gehört zu dieser Gewährung. Ein Gegenstand kann denselben Eintrag mit einer anderen Reichweite verwenden.

## Q47 · B07 – Aktivierungsarten

| ID | Aktivierungsart | Beispiel |
|---|---|---|
| AK1 | Passiv | Permanente Dunkelsicht |
| AK2 | Aktion | Eine Fähigkeit bewusst einsetzen |
| AK3 | Bonusaktion | Zusätzliche Fähigkeit im eigenen Zug |
| AK4 | Reaktion | Auf einen eingehenden Angriff reagieren |
| AK5 | Ohne Aktion | Eine zusätzliche Wirkung bei einem Treffer auslösen |
| AK6 | Teil einer Aktion | Einen einzelnen Angriff durch eine Fähigkeit ersetzen |
| AK7 | Zeitaufwand | Eine Minute zur Aktivierung |
| AK8 | Automatischer Auslöser | Eine Wirkung tritt bei erfüllter Bedingung ein |

- **AK9** Auslösebedingung als Beschreibung.
- **AK10** Wirkungsdauer einschließlich optionaler Konzentration.
- **AK11** Reichweite und Wirkungsbereich.
- **AK12** Einschränkungen, beispielsweise einmal pro Zug.

F01 zeigt die Angaben lesend an. Die automatische Prüfung von Auslösebedingungen und Aktionsökonomie bleibt dem späteren Regelkonzept vorbehalten.

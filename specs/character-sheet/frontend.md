# SP01 · Datenfluss und Feature-Grenzen

[F01](README.md) · [ADR 0008](../../docs/adr/0008-character-read.md) · [Abnahme CT03, CT08, CT18, CT19](testing.md)

Ab LA1 gelten die folgenden Vorgaben für die Anbindung des [Regelkerns](../mechanics/mechanics.md).

## Vom Abruf zur Anzeige

Das fachliche Composable koordiniert den [gemeinsamen Abruf](api.md). Der Adapter erstellt die typisierten Eingaben. Das Composable reagiert auf einen neuen Datenstand. Die Anwendungsschicht ruft die Charakterberechnung genau einmal je Durchlauf auf. Jeder Feature-Mapper übersetzt seinen Ausschnitt in Darstellungsdaten. Synchrone Komponenten zeigen sie an.

Bei B03 liefert die Berechnung für Geschicklichkeit 16 den Modifikator 3 samt Quellen. Die Komponente formatiert ihn als „+3“. Bei einem Sprachwechsel bleiben Zahlen und Quellen gültig. Das Anzeigen der Berechnung löst keine weitere Charakterabfrage aus.

| ID | Änderung | Wer entscheidet? |
|---|---|---|
| ARK-A | In einer Definition ist ein Bonus hinterlegt. | Die Datenquelle liefert den typisierten Effekt. |
| ARK-B | Ein Bonus ist für dieses Exemplar aktiv. | Die Mechaniken prüfen die Voraussetzungen und berechnen die abhängigen Werte. |
| ARK-C | Der Bonus wird in der Detailansicht mit Quellen und Beschriftung erklärt. | Das Feature ordnet die Beiträge an. Vue stellt sie in der gewählten Sprache dar. |
| ARK-D | Ein Abruf schlägt fehl. | Adapter und Abfrage unterscheiden technische Fehler und fehlende Figur. Die asynchrone Ansicht bietet die Wiederholung an. |

## Q99 · ARK8 – Importgrenze für Vue-Komponenten

Synchrone und asynchrone Vue-Komponenten dürfen weder Werte noch Typen aus `character-mechanics` oder `creature-mechanics` importieren. ARK8 gilt auch für `import type`, dynamische Importe und Re-Exporte.

**ViewModel**

Ein ViewModel beschreibt die im Frontend-Feature aufbereiteten Daten, die eine Ansicht für ihre Darstellung benötigt.

Das Feature übersetzt die fachlichen Ergebnisse in bedarfsgerechte ViewModels. Ein bloßer Typalias für einen Mechanics-Typ umgeht die Grenze und ist unzulässig. Einfache Werte können direkt als Props übergeben werden. Die Übersicht und die Detailansicht können unterschiedliche Ausschnitte desselben Berechnungsergebnisses nutzen.

- **AP7** Der Architekturtest muss in synchronen Vue-Komponenten sowohl Wert- als auch Typimporte aus beiden Mechanics-Paketen ablehnen.
- **AP8** Der Architekturtest muss in asynchronen Vue-Komponenten sowohl Wert- als auch Typimporte aus beiden Mechanics-Paketen ablehnen.

## Q100 · Frameworkunabhängige Anwendungsschicht im Frontend

**Frontend-Anwendungsschicht**

Frameworkunabhängige TypeScript-Module im Feature koordinieren den Aufruf des Regelkerns und die Aufbereitung der Ergebnisse für die Darstellung.

Im Frontend darf ausschließlich diese Schicht ausführbare Mechanics-Funktionen importieren. Für Charakterberechnungen verwendet sie gemäß PS6 die öffentlichen Einstiegspunkte von `character-mechanics`. Die fachliche Berechnungsreihenfolge bleibt gemäß PS5 im Regelkern. Architekturtests sichern diese Grenze und ARK8 ab.

| ID | Beispielmodul | Verantwortung |
|---|---|---|
| S1 | `AsyncCharacterSheet.vue` | Ladezustände und Fehler darstellen, erneutes Laden anbieten |
| S2 | `useCharacterSheet.ts` | Reaktivität und Datenfluss zwischen Abfrage und Anwendungsschicht koordinieren |
| S3 | `characterQuery.ts` | Daten über den Feature-Port abrufen und Caching konfigurieren |
| S4 | `buildCharacterSheet.ts` | Öffentliche Charakterberechnung aufrufen und Ergebnis an die ViewModel-Erstellung übergeben |
| S5 | `character-mechanics` | Fachliche Regeln auswerten und Berechnungsdetails liefern |
| S6 | `characterSheetViewModel.ts` | Ergebnisse in ansichtsbezogene Darstellungsdaten übersetzen |
| S7 | `CharacterSheet.vue` | Darstellungsdaten synchron über Props und Ereignisse verwenden |

Der Weg vom fachlichen Eingabemodell zum ViewModel ist ohne Vue, Browser, HTTP und Datenbank testbar. `AbilityScore.vue` erhält Attributwert und Modifikator über Props. Die Berechnung des Modifikators liegt im Regelkern, die Darstellung des Vorzeichens im Frontend.

## Q101 · Mechanics-Eingabemodell und direkte Frontend-Importe

Der API-Adapter übersetzt die Antwort gemäß API5 direkt in die öffentlichen fachlichen Eingabetypen von `character-mechanics`. Das Feature-Modell ergänzt bei Bedarf reine Anzeigedaten wie Porträts oder Notizen. Ein weiteres gleichartiges Fachmodell mit separatem Mapping entfällt. Queries und Composables können diese Daten über die Feature-Schnittstellen weiterreichen.

Für Bilder bildet der Frontend-Adapter gemäß [MED2, später Q217](../media/README.md) die URL aus der Medien-ID. Synchrone und asynchrone Vue-Komponenten erhalten fertige Bild-URLs als Anzeigedaten. Die Mechanics bleiben von Medien-IDs, Speicherzugriff und URL-Bildung unabhängig.

Die Matrix regelt direkte Mechanics-Importe im Frontend. Jede Freigabe gilt ausschließlich für öffentliche Einstiegspunkte von `character-mechanics`. Direkte Importe aus `creature-mechanics`, interne Paketpfade und Umgehungen über Re-Exporte sind ausgeschlossen.

| ID | Rolle | Typimporte | Funktionsimporte |
|---|---|---|---|
| IM1 | API-Client | Nein | Nein |
| IM2 | API-Adapter | Ja | Nein |
| IM3 | Feature-Ports | Ja | Nein |
| IM4 | Query | Nein | Nein |
| IM5 | Composable | Nein | Nein |
| IM6 | Frameworkunabhängige Anwendungsschicht | Ja | Ja |
| IM7 | ViewModel-Mapper | Ja | Nein |
| IM8 | ViewModel-Typdefinitionen | Nein | Nein |
| IM9 | Asynchrone Vue-Komponenten | Nein | Nein |
| IM10 | Synchrone Vue-Komponenten | Nein | Nein |

IM7 übersetzt die Ergebnisse in die von IM8 beschriebenen Darstellungsdaten. Die Grenzen gelten auch für die Module S4 und S6 aus Q100. Architekturtests decken die Freigaben und Verbote gemäß FE5–FE6 ab.

## Q102 · Fachliche Frontend-Module mit technischen Importgrenzen

- **FS1** Innerhalb eines Features liegen zusammengehörige Komponenten, Mapper und ViewModel-Typen im selben fachlichen Modul, etwa `overview/` oder `combat/`.
- **FS2** Das Feature bündelt die frameworkunabhängige Anwendungsschicht in `application/` und seine Ports in `ports/`. Dafür gelten IM6 und IM3.
- **FS3** Verbindliche Dateinamen unterscheiden die weiteren Rollen, etwa `…Mapper.ts`, `…ViewModel.ts`, `…Query.ts`, `use….ts`, `Async….vue` und synchrone Vue-Komponenten.
- **FS4** FE5–FE6 und IM1–IM10 gelten gemeinsam. Unbekannte Kategorien erhalten keine Importfreigabe. Die Architekturtests prüfen die Klassifizierung und die zulässigen Abhängigkeiten.

Q103 regelt die Zuordnung zu den Features.

## Q103 · Eigenständige fachliche Frontend-Features

| ID | Feature | Verantwortung in F01 |
|---|---|---|
| FT1 | `character-sheet` | Gemeinsamer Abruf, Aufruf der Charakterberechnung, Navigation, Zusammenstellung der acht Ansichten und eigene Module für Übersicht, Fertigkeiten, Kampf, Merkmale und Profil |
| FT2 | `inventory` | Darstellung und ViewModel-Mapper für das Inventar (NAV5) |
| FT3 | `spells` | Darstellung und ViewModel-Mapper für Zauberliste und Zauberdetails (NAV4) |
| FT4 | `resources` | Wiederverwendbare Darstellung und ViewModel-Mapper für Kapazitäten, beispielsweise in Kampf (NAV3) und Zaubern (NAV4) |
| FT5 | `notes` | Darstellung und ViewModel-Mapper für persönliche Notizen und Verknüpfungen (NAV8) |

- **FT6** Ein gemeinsamer API-Abruf gemäß Q64 versorgt alle fünf Features.
- **FT7** Die Anwendungsschicht von `character-sheet` ruft die Charakterberechnung einmal pro Durchlauf auf. FT2–FT5 verwenden die Ergebnisse ohne erneute Berechnung.
- **FT8** FT2–FT5 haben keine ausgehenden Feature-Abhängigkeiten. Die übergeordnete Ansicht in FT1 kombiniert ihre Beiträge.
- **FT9** Feature-übergreifende Importe verwenden die öffentlichen Einstiegspunkte `index.ts` und `ui.ts` gemäß Q111. Die Freigaben aus IM1–IM10 und die erlaubten Feature-Abhängigkeiten gelten weiterhin.
- **FT10** Features entstehen erst mit ihrer ersten konkreten Aufgabe. `characters` folgt erst bei eigenständiger Charakterverwaltung.
- **FT11** Für F01 ist zusätzlich zu FE7 die Abhängigkeit `character-sheet → notes` erlaubt.

Bearbeitung und Ressourcenverbrauch liegen außerhalb von F01.

## Q111 · Getrennte öffentliche Feature-Einstiegspunkte

| ID | Einstiegspunkt | Öffentlicher Vertrag |
|---|---|---|
| FP1 | `index.ts` | Frameworkunabhängige Schnittstellen, fachliche Fehler, Mapper und ihre Eingabe- und ViewModel-Typen |
| FP2 | `ui.ts` | Vue-Komponenten und ausdrücklich benötigte UI-Integrationen, etwa die Einrichtung der Übersetzungen |

- **FP3** Die Anwendungsschicht und FP1 bleiben direkt und transitiv frei von Abhängigkeiten auf FP2, Vue-Komponenten, Vue, Pinia, Pinia Colada und weitere UI-Frameworks. Auch der Pfad über ein anderes Feature muss diese Grenze einhalten.
- **FP4** Ein Feature veröffentlicht nur tatsächlich benötigte Exporte. Die beiden Einstiegspunkte erlauben keine zusätzlichen Feature-Beziehungen. Innerhalb des Features gelten weiterhin direkte Modulimporte.

Im Beispiel NAV5 bezieht die Anwendungsschicht von `character-sheet` den Inventar-Mapper über `@/features/inventory`. Die Ansicht importiert die Inventarkomponente über `@/features/inventory/ui`. Ein Pfad vom Mapper über einen Re-Export zu einer Vue-Komponente verletzt FP3.

## Q112 · Fachliche Ports und Vue-Injection trennen

- **DI1** Das Modul `ports/characterSource.ts` definiert den Port `CharacterSource` und die zugehörigen fachlichen Fehler. Der öffentliche Zugriff erfolgt über `index.ts`.
- **DI2** Ein separates Modul `characterSourceKey.ts` des Features definiert den typisierten Schlüssel `characterSourceKey`. Es darf `InjectionKey` aus Vue und den Port als Typ importieren. Für die Verdrahtung in der App exportiert `ui.ts` den Schlüssel.
- **DI3** Die Framework-Isolation gemäß FP3 erfasst auch reine Typimporte und transitive Pfade. Ports, Anwendungsschicht und `index.ts` dürfen weder Vue-Typen noch das Schlüsselmodul einbinden. Adapter beziehen den Port über FP1. Der Anwendungsstart stellt die Implementierung über den Schlüssel aus FP2 bereit.
- **DI4** Anwendungsstart, asynchrone Ansicht, Tests und Storybook verwenden denselben Schlüssel. Innerhalb des Features gelten direkte Modulimporte. Die typisierte Injection bleibt erhalten.

## Q113 · Zugriff auf die Anwendungsschicht über fachliche Composables

Die Matrix regelt die direkten Aufrufe im Frontend. Sie ergänzt IM1–IM10 und FP1–FP4. Zulässige Importe bleiben an die Feature-Grenzen gebunden. Re-Exporte dürfen die Regeln nicht umgehen.

| ID | Importierendes Modul | Anwendungsschicht | Query | Fachliches Composable |
|---|---|---|---|---|
| IG1 | Synchrone Vue-Komponente | Nein | Nein | Nein |
| IG2 | Asynchrone Vue-Komponente | Nein | Nein | Ja |
| IG3 | Fachliches Composable | Ja | Ja | Ja |
| IG4 | Query | Nein | – | Nein |
| IG5 | Anwendungsschicht | Ja | Nein | Nein |

- **IG6** Synchrone Komponenten zeigen Props und melden Eingaben über Ereignisse. Reine UI-Composables für Übersetzung, Fokus und responsive Darstellung sind zulässig.
- **IG7** Asynchrone Komponenten zeigen Anfragezustände und behandeln Benutzerinteraktionen. Sie leiten beispielsweise eine Wiederholung an das fachliche Composable weiter.
- **IG8** Fachliche Composables koordinieren den reaktiven Datenfluss zwischen Query und Anwendungsschicht. Ein UI-Composable mit dieser Verantwortung gilt als fachliches Composable.
- **IG9** Die frameworkunabhängige Anwendungsschicht koordiniert fachliche Operationen und die Aufbereitung der Ergebnisse.
- **IG10** Der Regelkern berechnet die fachlichen Ergebnisse.

`AsyncCharacterSheet.vue` bezieht Anfragezustände und Aktionen ausschließlich über `useCharacterSheet.ts`.

## Temporäre Indizes für Referenzen gemäß [Q163](../persistence/character-document.md#q163--charakterdokument-als-aggregat)

Gemäß [Q163-PG6 und Q163-PG7](../persistence/character-document.md) prüft der Backend-Adapter die Integrität der eingebetteten Referenzen. Die Mechanics dürfen aus ihren Eingaben lokale Indizes für die Berechnung bilden. Die frameworkunabhängige Frontend-Anwendungsschicht darf Referenzen für die Darstellung und Navigation auflösen. Diese Indizes bleiben auf den jeweiligen Datenstand beschränkt. Die Vue-Komponenten erhalten weiterhin die aufbereiteten Darstellungsdaten gemäß Q99–Q100 und Q113.

## Q114 · Gemeinsame Lebensdauer des Charakterbogens

Die übergeordnete Komponente `AsyncCharacterSheet` bleibt beim Wechsel zwischen NAV1–NAV8 und ihren Detailansichten eingebunden. Sie verwendet `useCharacterSheet` einmal für den geöffneten Bogen. `CharacterSheet` reicht den aktiven Ansichten ihre jeweiligen ViewModels als Props weiter.

| ID | Zuständigkeit | Verantwortlich |
|---|---|---|
| LC1 | Serverdaten und Cache | Pinia Colada |
| LC2 | Reaktiver Aufruf der Anwendungsschicht bei geänderten fachlichen Eingaben | `useCharacterSheet` |
| LC3 | Berechnung der fachlichen Ergebnisse | `character-mechanics` |
| LC4 | Aktive Ansicht, Detailziel und Verlauf | Router |
| LC5 | Lokaler UI-Zustand | Komponenten, bei Bedarf Pinia |
| LC6 | Lebensdauer des gemeinsamen Bogens | `AsyncCharacterSheet` |

Ein reiner Ansichts- oder Detailwechsel löst weder einen erneuten Charakterabruf noch eine vollständige Neuberechnung aus. Die Auswahl der Ansicht ist keine fachliche Eingabe. Ein geänderter fachlicher Datenstand löst einen gemeinsamen Berechnungsdurchlauf gemäß FT7 aus. Beim erneuten Öffnen des Bogens sowie bei Tab-Rückkehr und Wiederverbindung gelten die Aktualisierungsregeln aus W03/ID05. Der UI-Store hält keine zweite vollständige Charakterkopie.

## Q104 · Explizite Eingaben für die Feature-Mapper

- **FI1** Jedes untergeordnete Feature definiert den fachlichen Eingabetyp seines öffentlichen ViewModel-Mappers.
- **FI2** Die Anwendungsschicht von `character-sheet` stellt pro Mapper nur die benötigten Daten aus dem gemeinsamen Berechnungsergebnis und den ergänzenden Feature-Daten zusammen.
- **FI3** Die Mapper erhalten weder das vollständige Charaktermodell noch das gesamte Berechnungsergebnis. Sie greifen auf keinen gemeinsamen reaktiven Store zu.
- **FI4** `character-sheet` kombiniert die zurückgegebenen ViewModels und die öffentlichen Komponenten in der jeweiligen Ansicht. FT6–FT9 und IM1–IM10 gelten weiterhin.

Für NAV4 erhält der Mapper von `spells` die Zauber und ihre Zauberquellen, der Mapper von `resources` die relevanten Kapazitäten. Für die gemeinsame Darstellung benötigt keines der beiden Features einen Import aus dem anderen.

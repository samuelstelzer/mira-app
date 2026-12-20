# ADR 0003 · Gemeinsamer TypeScript-Workspace

**Beschlossen am 19.12.2026 · Zielarchitektur.** Ersetzt die frühere Aufteilung ADR-RS1–ADR-RS2 mit einem separaten Rules-Repository. Infrastruktur und private Spielunterlagen bleiben außerhalb der App.

## Kontext

Eine Änderung am Format eines Eintrags kann Builder, Import und fachliche Eingaben zugleich betreffen. Ein gemeinsames Repository erlaubt, die betroffenen Verträge und Verbraucher zusammen zu prüfen. Für die spätere Wiederverwendung sollen die Paketgrenzen auch innerhalb des Repositorys gelten.

## Q75 · ARK1 – Eigenständiges TypeScript-Paket im App-Monorepo

**Regelkern**

Der Regelkern im App-Monorepo führt fachliche Berechnungen auf Basis übergebener Daten und Regeldefinitionen aus. Q79 teilt ihn in zwei eigenständige TypeScript-Pakete auf.

App und Regelkern werden gemeinsam entwickelt. Strikte Schnittstellen und unabhängige Prüfungen sollen die spätere Auslagerung ohne fachlichen Umbau ermöglichen. Die Zuordnung regelt Q76.

## Q76 · Monorepo und Paketstruktur

Maßgeblich sind klare Zuständigkeiten und geringe laufende Pflege für einen Solo-Entwickler. Eine spätere Extraktion soll möglich bleiben.

- **REPO1** Gemeinsames Git-Monorepo für die Anwendungen, Fachpakete und das Kompendium.
- **REPO2** Eigenständige Pakete [`@mira/creature-mechanics`](../../mechanics/creature/) und [`@mira/character-mechanics`](../../mechanics/character/).
- **REPO3** Eigenständiges Teilprojekt `compendium/` im Monorepo.
- **REPO4** Sprachunabhängige Regeldefinitionen und Schemas im Kompendium. LA-K verwendet den synthetischen Paketbestand gemäß Q66 und Q135.
- **REPO5** Fachliche TypeScript-Typen in den jeweils zuständigen Mechanics-Paketen.
- **REPO6** Technisch erzwungene Abhängigkeitsgrenzen.
- **REPO7** Zentraler pnpm-Workspace mit gemeinsamem Lockfile im Repository-Root.
- **REPO8** Vorerst kein separates `rule-contracts`-Paket.
- **REPO9** Eigenständige Tests und Typechecks je Anwendung und Paket.
- **REPO10** Gemeinsame Entwicklungsbefehle über mise.

## Q78 · Benennung von Wissensbasis und Charaktermechaniken

**Kompendium (NAM1, compendium)**

Die fachlich getrennte Wissensbasis des Monorepos enthält Regelwissen, Einträge, Quellen, Schemas und die Aufbereitung der Regelpakete gemäß [Glossar/G04](../glossary.md).

**Charaktermechaniken (NAM2, character-mechanics)**

Das TypeScript-Paket aus Q75 bündelt die ausführbaren Mechaniken für Charaktere. Die Benennung lässt eigene Zuständigkeiten für Begegnungen und Kampf zu.

Die Platzierung regelt Q76. ARK8 gilt weiterhin.

## Folgen

Der Workspace umfasst das bestehende Frontend und das [TypeScript-Backend](0004-backend.md). [LA-K](../../specs/compendium/README.md) ergänzt Schema und Builder gemäß [ADR 0005](0005-compendium.md). Die erste berechnete Übersicht in LA1 benötigt die beiden [Mechanics-Pakete](0007-mechanics.md). Jedes Paket entsteht mit seinem ersten Anwendungsfall.

Der gemeinsame Versionsstand vereinfacht Änderungen über mehrere Pakete. Die getrennte Nutzbarkeit muss durch öffentliche Einstiegspunkte, unabhängige Tests und Importprüfungen nachgewiesen werden. CT19 erweitert die Gegenproben mit jedem neuen Paket.

# Tests schreiben und prüfen

Diese Regeln gelten beim Schreiben, Erweitern und Prüfen von Tests. Die [Prüfmatrix](quality.md) definiert die Läufe. Die [BFF-Regeln](../bff/AGENTS.md#test-ownership) und [Frontend-Regeln](../frontend/AGENTS.md#tests-and-stories) ordnen Testgrenzen, Dateinamen und Ablage zu.

## Verhalten und Isolation

- **TS1** Wähle die einfachste Testebene, die einen konkreten Fehler zuverlässig erkennt. Leite Fälle aus Anforderungen, Grenzwerten, Fehlerpfaden und fachlichen Invarianten ab. Prüfe nur Invarianten, die das Typsystem offenlässt. Das bloße Wiederholen einer Datendeklaration liefert keinen Verhaltensnachweis.
- **TS2** Halte jeden Fall unabhängig von Reihenfolge und Vorgängern. Erzeuge einen minimalen, definierten Ausgangszustand mit synthetischen Daten. Das Aufräumen gibt Ressourcen frei. Die Isolation muss auch nach dem Abbruch eines vorherigen Tests funktionieren.
- **TS3** Gliedere jeden Fall in Arrange, Act und Assert. Bereite die Daten und Abhängigkeiten vor, führe genau die zu prüfende Aktion aus und prüfe ihr Ergebnis. Trenne unabhängige Szenarien. Mehrere Aussagen über dasselbe Ergebnis gehören zusammen.
- **TS4** Prüfe den öffentlichen Vertrag anhand unabhängig bestimmter Erwartungen. Dazu gehören Rückgabewerte, vereinbarte Fehlertypen und Meldungen, Zustandsänderungen und erforderliche externe Wirkungen. Interne Aufrufzahlen, private Zustände und Zwischenschritte bleiben frei veränderbar. Prüfe komplexe interne Regeln über die öffentliche Schnittstelle oder gib ihnen bei eigener Verantwortung ein eigenes Modul.
- **TS5** Übergib Abhängigkeiten explizit. Verwende kleine Stubs oder Fakes an Ports. Setze Mocks, Spies und Interaktionsprüfungen nur für vertraglich erforderliche Interaktionen ein. Vermeide selbst erzeugte Abhängigkeiten, Singletons und Service-Locators in isoliert geprüfter Logik. Halte Hilfscode und Daten klein.
- **TS6** Bewahre bei bestehenden Tests den fachlichen Zweck. Behalte die Struktur bei gezielten Korrekturen bei und melde Abweichungen separat, sofern der Auftrag keine Umstrukturierung umfasst. Aktualisiere veraltete Testnamen. Kommentare und Docstrings erklären nur schwer erkennbare Hintergründe.

## Python und pytest

- **PY1** Gruppiere Fälle einer Funktion, Methode oder Klasse in `Test<Unit>`, etwa `TestReadCharacter`. Benenne die Fälle nach der Vorbedingung oder Aktion, etwa `test_given_two_characters` oder `test_when_source_is_unavailable`. Lass den Zusatz `_then_<expected_result>` weg.
- **PY2** Nutze für einfache Daten Konstanten oder Funktionsaufrufe. Verwende Fixtures für gemeinsam benötigte Ressourcen mit eigenem Lebenszyklus. Bevorzuge explizite Abhängigkeiten. Nutze `patch` und `monkeypatch` nur bei bewusst enger Kopplung.
- **PY3** Parametrisiere gleichartige Fälle mit `@pytest.mark.parametrize`. Gib komplexen Fällen über `pytest.param(..., id="...")` sprechende IDs. Trenne unterschiedliche Abläufe in eigene Tests. Vermeide Fallunterscheidungen im Test.

## TypeScript, Vue und Vitest

- **VT1** Gruppiere eine Einheit im äußeren `describe` und Szenarien in verschachtelten `describe`-Blöcken mit `given …` oder `when …`. Lege Vorbereitung und Aktion in das jeweils nächste passende `beforeEach`. Verwende `it` für die Assertions. Formuliere die Erwartung in der dritten Person Präsens, etwa `it("shows the retry action", …)`.
- **VT2** Verwende `it.each` oder `describe.each` für gleichartige Fälle mit unterschiedlichen Eingaben. Trenne Szenarien mit verschiedenen Aktionen.
- **VT3** Mounte im ersten `beforeEach` eine repräsentative Komponente. Ändere reaktive Props mit `await wrapper.setProps(...)`. Warte gezielt auf das konkrete Promise oder den relevanten Zeitablauf. Verwende weder `flushPromises()` noch `nextTick()` als Wartehilfe.
- **VT4** Rendere echte Kindkomponenten. Ersetze ein Kind nur, wenn es zusätzliche Abhängigkeiten benötigt, selbst asynchron lädt oder sonst Prüfungen seiner Interna erzwingen würde. Prüfe bloße An- oder Abwesenheit nur bei bedingter Darstellung.
- **VT5** Vermeide Modul-Mocks. Falls erforderlich, platziere `vi.mock()` auf Modulebene und setze die Mocks im ersten `beforeEach` unter dem äußeren `describe` zurück.

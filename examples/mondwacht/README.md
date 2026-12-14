# Mondwacht · G05

Der erste bestätigte Entwurf vom 14.12.2026 lässt sich über [index.html](index.html) lokal öffnen. Wähle eine Seite und das Format. Sonne und Mond wechseln den Modus, DE und EN die Sprache. Alle Figuren, Spielstände und Texte sind synthetisch. Die sieben Illustrationen wurden für diesen Entwurf generiert.

## Storyboard für die Spielansicht

| ID | Szene | Erwartung |
|---|---|---|
| SB1 | Mira öffnet die [Startseite](mobil/start.html). | Das [Porträt](bilder/mira.png) vor dem [Bergtal](bilder/tal.png) kennzeichnet die gewählte Figur. |
| SB2 | Am Tisch wechselt Mira zur [mobilen Spielansicht](mobil/spiel.html). | Mira Thalwind, Stufe 5, 31 von 42 TP. Der Balken zeigt den aktuellen Anteil. |
| SB3 | Am Rechner öffnet Mira die [breite Spielansicht](desktop/spiel.html). | Dieselben Daten, daneben die [Ganzkörperillustration](bilder/reise.png). |
| SB4 | Die [aktuellen TP sind unbekannt](mobil/spiel.html?hp=%3F). | Der Wert ist als unbekannt erkennbar. Die 42 maximalen TP bleiben sichtbar. Kein gefüllter oder leerer Balken täuscht einen bekannten Wert vor. |
| SB5 | Mira hat [0 TP](mobil/spiel.html?hp=0). | Die Null ist sichtbar. Der Balken ist leer. |
| SB6 | Mira hat [volle TP](desktop/spiel.html?hp=42). | 42 von 42 TP und ein voller Balken. |

Für W03 verwenden Storybook und der Datenbankaufbau die Werte aus [mira.json](mira.json). Für SB4–SB6 ändert sich nur `currentHitPoints` auf `null`, `0` beziehungsweise `42`. Die Datei ist eine Testfigur. Der HTTP-Vertrag entsteht aus der OpenAPI-Beschreibung des BFF. Im E2E-Test lädt die App den Spielstand über den BFF aus PostgreSQL. Die HTML-Studie bleibt eine eigenständige Momentaufnahme.

## Weitere Szenen

| ID | Ablauf | Bildmaterial |
|---|---|---|
| SB7 | Mira prüft [Fertigkeiten und Ausrüstung](mobil/fertigkeiten.html), liest ihr [Profil](desktop/profil.html) und öffnet die [Notiz zur Fährglocke](mobil/notizen.html). | Porträt und Ganzkörperillustration |
| SB8 | Auf der [Karte der Nebelmark](desktop/karte.html) führt Mondhafen zu [Oda Kupfergrund](mobil/person.html). | [Karte](bilder/karte.png) und [Oda](bilder/oda.png) |
| SB9 | Am Sternensee entdeckt Mira den [Sternenpfad](mobil/zauber.html), am Wachtfels den [Nebelkompass](mobil/gegenstand.html). | [Sternenhirsch](bilder/hirsch.png) und [Kompass](bilder/kompass.png) |

Die weiteren Beispieltexte, Inventarwerte, Notizen und Orte sind in [seiten.js](seiten.js) in Deutsch und Englisch enthalten. Bei neuen Storyboards und Storybook-Stories diese Beispiele und Bilder wiederverwenden. Wiki-Inhalte sind fiktive Anschauungsbeispiele und keine Regelquelle. Bearbeitungen im Prototyp werden nicht dauerhaft gespeichert.

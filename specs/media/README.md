# MED · Medienmanagement

| ID | Liefergrenze | Ergebnis |
|---|---|---|
| MED1 | Bei den ersten Bildreferenzen | Optionale stabile UUIDs nach Q215. Keine Speicherpfade im Charakterdokument. |
| MED2 | F01 | Der Frontend-Adapter ordnet den bekannten IDs synthetische lokale Bild-URLs zu. Für die Übersicht genügen die vorhandenen Mondwacht-Assets. Weitere Bilder wie Oda folgen bei Bedarf. Ohne Zuordnung bleibt der Bogen lesbar. Storybook funktioniert ohne Backend. |
| MED3 | Separater Ausbau | Metadaten, Leseport und geschützter Bildabruf nach Q216–Q217. Upload, Verwaltung und S3-Anbindung folgen eigenständig. |

Der [Charakterabruf](../character-sheet/api.md) und die Mechanics bleiben von der Speicherung unabhängig. [CT12, CT16 und CT17](../character-sheet/testing.md) unterscheiden lokale Zuordnung und späteren Bildabruf.

## Q215 · Zielarchitektur für Bilder

Die Bilddateien liegen im Zielbetrieb in einem S3-kompatiblen Objektspeicher. PostgreSQL hält die zugehörigen Metadaten in `app.media`. Die Tabelle enthält die stabile UUID `id`, den internen Objektschlüssel `storage_key`, den Medientyp `content_type` sowie `created_at` und `updated_at`. Der Backend-Adapter kapselt den Zugriff auf den Speicher.

| ID | Bild | Optionale Referenz in PS-D2 |
|---|---|---|
| PR1a | Charakterporträt | `portraitId` an der Figur |
| PR1b | Ganzkörperillustration | `illustrationId` an der Figur |
| [BE6](../character-sheet/profile.md) | Porträt einer Beziehung | `portraitId` am jeweiligen Beziehungseintrag |

Die Referenzen enthalten die UUID des Mediums. Die Bilddateien, internen Objektschlüssel und Auslieferungs-URLs bleiben außerhalb des Charakterdokuments. Der Browser lädt die Bilder gemäß DL3 separat über URLs. Die Anzeigedaten bleiben außerhalb der Eingaben für die Mechanics. Ein Bild-Upload gehört gemäß P17 weiterhin nicht zum lesenden Umfang von F01.

## Q216 · Dateiadapter ab MED3

Der synthetische Seed für MED3 legt für die verwendeten synthetischen Bilder aus `examples/mondwacht/bilder/` stabile UUIDs und die Metadaten gemäß PS-D10 in `app.media` an. Das Backend liefert die zugehörigen Dateien in den Testumgebungen mit. Die Anwendungsschicht definiert den lesenden Port `MediaStorage`. Der Adapter `FileSystemMediaStorage` liest die Dateien anhand des internen `storage_key` aus dem dafür vorgesehenen Verzeichnis.

Der BFF ordnet eine Medien-ID der gespeicherten Datei und ihrem `content_type` zu. Die Vue-Komponenten erhalten für PR1a, PR1b und BE6 die aufbereiteten Bild-URLs. Direkte Importe dieser Bilder in den Komponenten entfallen. Rein dekorative Hintergrundbilder bleiben Frontend-Assets.

Beim späteren Wechsel zu `S3MediaStorage` bleiben die Medien-IDs, PS-D2 und der API-Vertrag erhalten. F01 benötigt weder einen Bucket noch Schreibzugriff auf die Bilddateien.

## Q217 · Separater Bildabruf über die Medien-ID

Der Charakterabruf liefert für PR1a, PR1b und BE6 die optionalen UUIDs gemäß Q215. Die Antwort enthält weder Bild-URLs noch interne Speicherschlüssel. Der Frontend-Adapter bildet gemäß API5 ab MED3 für jede vorhandene Referenz die URL `/api/media/{mediaId}`. Fehlt die Referenz, entfällt der Abruf.

Der Browser lädt das Bild gemäß DL3 über `GET /api/media/{mediaId}`. Der BFF prüft bei jedem Abruf den Zugriff auf das konkrete Medium. Im synthetischen Test sind ausschließlich die der synthetischen Referenzfigur zugeordneten Bilder freigegeben. Der BFF liest das Bild über `MediaStorage` und liefert die Bilddaten mit dem in `app.media.content_type` hinterlegten Medientyp. API6 umfasst beide Endpunkte.

Die URL bleibt beim Wechsel des Speicheradapters stabil. Eine spätere Weiterleitung auf eine kurzlebige signierte URL wäre am Medienendpunkt möglich. Die gemäß DL4 wiederverwendeten Charakterdaten bleiben davon unabhängig.

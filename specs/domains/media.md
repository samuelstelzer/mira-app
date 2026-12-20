# Images

**RULE-040** Character `portraitId` and `illustrationId` and each relationship's `portraitId` are independent optional UUIDs. Keep bytes, storage keys and delivery URLs outside the character document and Mechanics. Resolve known synthetic images in the frontend adapter. Unknown or absent mappings leave the sheet usable. Storybook works independently. Decorative backgrounds remain frontend assets.

## Protected delivery

For a separate protected read path construct `/api/media/{mediaId}` only for present references. Authorize the specific image on every GET. Synthetic access covers only the fixture's assigned images. Return bytes with the stored content type. Vue receives resolved URLs. Keep character data reusable independently of image requests.

Seed stable UUIDs and `app.media` metadata (`id`, `storage_key`, `content_type`, `created_at` and `updated_at`) for packaged [sample images](../../examples/mondwacht/bilder/). Read through a `MediaStorage` port with `FileSystemMediaStorage` rooted in the designated directory. Switching to `S3MediaStorage` preserves identities, document, URL and API. A short-lived signed redirect is possible later. Upload and management are independent.

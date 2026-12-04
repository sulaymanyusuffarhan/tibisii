# Homepage editor

The administrator workspace provides **Homepage editor** at `/admin/homepage` for accounts with `pages.manage`. Saves require `pages.publish` because the current homepage-section model has no draft/review state and edits are applied live.

## Editable blocks

- Hero carousel: up to eight bilingual slides, with an approved image, title, kicker, description, alt text and CTA. Slides can be reordered or removed. Rotation pauses on hover/focus, has a pause/resume button and respects `prefers-reduced-motion`.
- Welcome/introduction: image, bilingual headline and copy, eyebrow and quotation, alt text and link.
- Services, events and publications: bilingual heading, subtitle, description, CTA, image, image alt text, and visibility.

Images are selected through the media library or provided as a same-site path / HTTPS URL. Images delivered from `/api/media/...` must be approved as public images. Provide alt text in at least one language for every configured image.

## Data model

The existing `homepage_sections` table stores these five blocks. The carousel slides and introduction eyebrow/quotation are stored in its existing `config_json` JSONB field, so this feature does not add a database migration. The homepage reads the same rows; hidden blocks are omitted from the public page.

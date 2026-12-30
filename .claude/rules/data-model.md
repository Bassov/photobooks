---
paths:
  - 'src/**/*.{ts,tsx}'
---

# Data model

Canonical shape (see `src/core` / `openspec/specs/book-core/`): `book.json` as book → spreads → frames, plus assets map and ordered gallery of asset ids. On disk `book.json` holds only the photos the book uses and `photoList: { count }`; the full tray (every gallery id in order with its record) is `photos.json` beside it, joined on load (`src/project/photoList.ts`, spec `library-storage`). In memory the book is whole. Pages are derived from spreads — do not store `pages[]` or slots; assets are ids only, never `File` / `Blob` / handles; no parallel schemas without an OpenSpec change.

- Current `schemaVersion`: `CURRENT_SCHEMA_VERSION` in `src/core/schema.ts`. Books MAY include optional `title` (string, may be empty; migration writes `""` when absent). Asset map values MAY include identity (`sourceRootId`, `relativePath`, `byteSize`, `mtimeMs`, `contentHash` as 64 lowercase hex SHA-256) and optional metadata (`widthPx`/`heightPx`, EXIF `orientation` 1..8, `capturedAt`, `colorSpace`, `iccProfileName`, `mime`, `meta` with title/caption/keywords/camera/lens/gps). GPS is stored only on user opt-in and must not leave the library in site export. Book summaries always expose `title` as a string (`""` when missing).
- Physical units are millimeters; crop is `{ zoom ≥ 1, center }` in normalized source space.
- Validate load boundaries with Zod (`parseBook`); refuse newer `schemaVersion`; migrate supported older versions.
- Prefer immutable updates with structural sharing (`updateSpread` / `updateFrame`).

## ADDED Requirements

### Requirement: Drawn tiles ask for thumbs; unreadable files are named wherever they stand

The tray SHALL ask for a photo's thumb only from its drawn tile (the strip's view and near it); the gallery's other thumbs SHALL come from the idle background warm lane. An import SHALL name a HEIC/HEIF file whose head is a HEIC `ftyp` box under "not added" at import, without a decode (the placeholder tile stays). A decode failure the tray's warm lane meets SHALL reach the import as a tile's failed decode does, so a file far from the view is named too.

#### Scenario: Damaged HEIC far from the view

- **WHEN** a folder of 1,000 photos holds a HEIC stub whose tile is not drawn
- **THEN** it is named under "not added" once the folder is read, with nobody scrolling

#### Scenario: A thousand photos ask for few thumbs

- **WHEN** the tray shows 1,000 photos before any scroll or idle time
- **THEN** fewer than 100 thumbs are asked for, each by a drawn tile

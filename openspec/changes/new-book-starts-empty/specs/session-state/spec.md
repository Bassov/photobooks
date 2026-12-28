## MODIFIED Requirements

### Requirement: Session-only book saves nothing

The project session SHALL open a book that belongs to no library (the kit's sample trip) only while no library book is open, and MUST NOT write it anywhere: no library write, no book lock, no active-id or leave-copy write, no autosave after an edit, no derived-cache identity. A reload MUST show Start, not the book. The sample's photos SHALL be read only from the kit's pinned origin, the only origin `connect-src` adds; a failed, missing or slow (> 10 s) read is a typed failure. The sample SHALL be made, as it demonstrates a finished book (the only book the app lays out; a book made from a folder starts empty): the making reads its photos, sorts them by date taken then name and fills the book; each photo is named by its file (`03.webp`) and described by the kit's text. A `Skip` while the sample is read SHALL sort and fill it at once; its thumbs go on landing.

#### Scenario: The sample opens and leaves no trace

- **WHEN** the sample is opened from Start with the host reachable and the user then edits the book
- **THEN** the editor shows `Thailand, summer 2026`, 280 × 210 mm, 91 photos in kit order, and no storage, session-state or leave-copy write happens

#### Scenario: The sample is made and filled

- **WHEN** the sample opens and its photos are read
- **THEN** the making runs reading, sorting, placing and done, and at least 80 of the 91 photos are placed on more than the empty book's spreads

#### Scenario: Skip while the sample is read

- **WHEN** `Skip` is pressed while the sample's photos are still being read
- **THEN** the making goes to done at once with at least 80 of the 91 photos placed, and every photo still gets its thumb

#### Scenario: Host down

- **WHEN** the first photo read fails or times out
- **THEN** opening returns a typed failure and the surface stays where it was

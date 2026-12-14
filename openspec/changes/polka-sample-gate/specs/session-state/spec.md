## ADDED Requirements

### Requirement: Session-only book saves nothing

The project session SHALL open a book that belongs to no library (the kit's sample trip) only while no library book is open, and MUST NOT write it anywhere: no library write, no book lock, no active-id or leave-copy write, no autosave after an edit, no derived-cache identity. A reload MUST show Start, not the book. The sample's photos SHALL be read only from the kit's pinned origin, the only origin `connect-src` adds; a failed, missing or slow (> 10 s) read is a typed failure.

#### Scenario: The sample opens and leaves no trace

- **WHEN** the sample is opened from Start with the host reachable and the user then edits the book
- **THEN** the editor shows `Thailand, summer 2026`, 280 × 210 mm, 91 photos in kit order, and no storage, session-state or leave-copy write happens

#### Scenario: Host down

- **WHEN** the first photo read fails or times out
- **THEN** opening returns a typed failure and the surface stays where it was

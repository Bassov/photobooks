## MODIFIED Requirements

### Requirement: Library-backed import, autosave, and save indicator

Library-backed import MUST register a source root and write identity fields (path/size/mtime); session-only import without a library MAY stay session-only. Dirty library-backed books SHALL autosave after idle debounce (reuse durable save path; MUST NOT start during drag/zoom); a change that keeps arriving (the portions of a folder read) MUST NOT put a pending save off by more than 3 s from its first pending moment. Text typed in a field that writes into the book (caption, text frame, cover title, spine, back, book name, master name) SHALL reach the book a moment after the last key and when the field, the page or the tab is left, as one undo step with its kept text; Esc SHALL take it back. Hiding, reloading or closing the page with unsaved edits (every field's typed draft included) SHALL start the save at once; when the edit journal does not hold the newest edit, a synchronous copy of its record SHALL go to `localStorage`, and closing SHALL ask first only when neither holds it or the last save failed. During an active photo-folder import, progressive gallery/asset flushes MUST be durable enough that a mid-import reload can restore already-imported gallery ids (and book placements) from library book JSON without waiting for content hashes. The photo-folder handle MUST be remembered in IndexedDB after the first yielded import batch. Chrome SHALL show clean / pending / saving / error indicator without page scroll; it MUST NOT show clean while typed text waits to reach the book.

#### Scenario: Idle edit autosaves; gesture waits

- **WHEN** the user edits then idles (no gesture)
- **THEN** storage holds the update; if a gesture spans the debounce, autosave waits until it ends

#### Scenario: Mid-import reload restores partial gallery

- **WHEN** a library-backed folder import reloads after flushing some assets
- **THEN** those gallery ids restore immediately and photo-root restore can continue background import

#### Scenario: An edit during a folder read reaches the disk

- **WHEN** the user edits while the photos of a folder keep arriving
- **THEN** the save starts within 3 s of the edit

## ADDED Requirements

### Requirement: Edit journal

Each edit of a library book held by this tab SHALL be written, without the edit waiting, into an IndexedDB record of its own database (`photobooks-journal`), one per library and book: the small `book.json` of the newest edit and the disk state (hash of the `book.json` text read or written) it follows from. A finished save that covers it SHALL remove it; a save with newer edits after it SHALL give it the new disk state. On open the disk SHALL be read first; a record that follows from exactly that state, with no edit since the open, SHALL be applied (joined with the disk's tray) and saved; any other record MUST NOT overwrite the disk: the person SHALL be asked in the kit's dialog whether to keep the edits as a copy of the book (a new book) or discard them. Duplicate and a shelf rename SHALL use the record as the leave copy was used. A failing, full or blocked database MUST NOT stop editing or the save to disk. A full-book leave copy an older build left SHALL be taken once. Deleting a book SHALL delete its record.

#### Scenario: A killed page keeps its edit

- **WHEN** the page's process ends right after an edit, before the save reached the disk
- **THEN** opening the book again shows the edit and saves it

#### Scenario: A disk that moved on wins

- **WHEN** the book's `book.json` was written elsewhere (another computer, a cloud copy, another tab or browser) after this browser's record
- **THEN** the book opens as on disk, nothing is written over it, and the question offers Keep as a copy and Discard

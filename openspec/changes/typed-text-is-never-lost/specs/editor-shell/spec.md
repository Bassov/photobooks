## MODIFIED Requirements

### Requirement: Library-backed import, autosave, and save indicator

Library-backed import MUST register a source root and write identity fields (path/size/mtime); session-only import without a library MAY stay session-only. Dirty library-backed books SHALL autosave after idle debounce (reuse durable save path; MUST NOT start during drag/zoom). Text typed in a field that writes into the book (caption, text frame, cover title, spine, back, book name, master name) SHALL reach the book a moment after the last key and when the field, the page or the tab is left, as one undo step with its kept text; Esc SHALL take it back. Hiding, reloading or closing the page with unsaved edits (every field's typed draft included) SHALL start the save at once and keep a synchronous per-book leave copy in browser storage; the next open of that book SHALL apply and save the copy, and closing SHALL ask first only when no copy could be kept or the last save failed. During an active photo-folder import, progressive gallery/asset flushes MUST be durable enough that a mid-import reload can restore already-imported gallery ids (and book placements) from library book JSON without waiting for content hashes. The photo-folder handle MUST be remembered in IndexedDB after the first yielded import batch. Chrome SHALL show clean / pending / saving / error indicator without page scroll; it MUST NOT show clean while typed text waits to reach the book.

#### Scenario: Idle edit autosaves; gesture waits

- **WHEN** the user edits then idles (no gesture)
- **THEN** storage holds the update; if a gesture spans the debounce, autosave waits until it ends

#### Scenario: Mid-import reload restores partial gallery

- **WHEN** a library-backed folder import reloads after flushing some assets
- **THEN** those gallery ids restore immediately and photo-root restore can continue background import

#### Scenario: Text typed without Enter is kept

- **WHEN** the user types a caption and reloads without pressing Enter
- **THEN** the indicator is not clean while the text waits, and after the reload the caption is in the book

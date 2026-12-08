## MODIFIED Requirements

### Requirement: Save, restore, and identity-keyed previews

Ctrl/Cmd+S (and chrome save) SHALL persist gallery/layout for a library-backed book, also from the open text box (its typed text included, no browser save dialog); typed failures surface as non-blocking status without clearing memory. Reload with granted handle and in-tab active book id SHALL restore that book; without in-tab id but with granted handle, show library; with no usable handle, show welcome or unsupported; failed restore clears stale book state appropriately. After restore/save+reload, thumbnails and placed frames SHALL rehydrate from derived cache when durable identity is complete (thumb derivative MAY fill a missing zoom tier); landscape crop MUST NOT be square-forced. Books that only have legacy `contentHash`-keyed cache rows MAY miss once and regenerate. When gallery assets have durable identity but no live original `File` in session, the editor SHALL surface them via the missing-assets relink flow (pill + dialog) rather than silently treating them as permanently gone.

#### Scenario: Reload restores saved identity-keyed book

- **WHEN** an identity-complete library-backed book is saved and reloaded with a granted handle and in-tab id
- **THEN** gallery ids, placements, thumbs, and placed frames match the saved durable state without requiring `hashContent`

#### Scenario: Missing originals open relink UI

- **WHEN** a restored book has gallery assets with durable identity but no live session File for those assets
- **THEN** the missing-assets pill and relink dialog are available and the book stays editable

### Requirement: Library-backed import, autosave, and save indicator

Library-backed import MUST register a source root and write identity fields (path/size/mtime); session-only import without a library MAY stay session-only. Dirty library-backed books SHALL autosave after idle debounce (reuse durable save path; MUST NOT start during drag/zoom). Hiding, reloading or closing the page with unsaved edits (the open text box's draft included) SHALL start the save at once and keep a synchronous per-book leave copy in browser storage; the next open of that book SHALL apply and save the copy, and closing SHALL ask first only when no copy could be kept or the last save failed. During an active photo-folder import, progressive gallery/asset flushes MUST be durable enough that a mid-import reload can restore already-imported gallery ids (and book placements) from library book JSON without waiting for content hashes. The photo-folder handle MUST be remembered in IndexedDB after the first yielded import batch. Chrome SHALL show clean / pending / saving / error indicator without page scroll.

#### Scenario: Idle edit autosaves; gesture waits

- **WHEN** the user edits then idles (no gesture)
- **THEN** storage holds the update; if a gesture spans the debounce, autosave waits until it ends

#### Scenario: Mid-import reload restores partial gallery

- **WHEN** a library-backed folder import reloads after flushing some assets
- **THEN** those gallery ids restore immediately and photo-root restore can continue background import

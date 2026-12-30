# library-storage Specification

## Purpose

Defines the domain library persistence contract: listing and mutating books and library metadata through typed results, with a memory adapter proven by a shared contract suite for later platform adapters.

## Requirements

### Requirement: Domain library storage API

The system SHALL expose a domain library storage API that lists books, creates/loads/saves/deletes books, and reads/updates library metadata using domain types only. The API MUST NOT accept or return file paths, raw bytes, or platform handles. Book summaries SHALL include `id` and the book document `title`. When a listed book document parses successfully, the summary MUST also include `spreadCount` (number of spreads) and the page trim size as `pageWidthMm` / `pageHeightMm` from `settings.trim`. When the adapter can observe a book document modification time, the summary MUST also include `editedAtMs` (UTC epoch milliseconds). Corrupted or unreadable books MAY omit optional enrichment fields while still listing `id` and `title` (empty title when unknown).

#### Scenario: Empty library lists no books

- **WHEN** a new memory library storage is created
- **THEN** listing books returns an empty list and library metadata is available

#### Scenario: Create then list

- **WHEN** a valid book is created in library storage
- **THEN** listing books includes a summary for that book id with the document `title`

#### Scenario: Listed summary carries document title

- **WHEN** a book with `title` `"Summer"` is created and books are listed
- **THEN** the summary for that book includes `title` `"Summer"`

#### Scenario: Listed summary carries spread count and page trim

- **WHEN** a valid book with N spreads and trim width/height is created and books are listed
- **THEN** the summary for that book includes `spreadCount` N and matching `pageWidthMm` / `pageHeightMm`

#### Scenario: Listed summary carries edited time when known

- **WHEN** a valid book is listed and the adapter knows its document modification time
- **THEN** the summary includes `editedAtMs` for that book

#### Scenario: Save then load round-trip

- **WHEN** an existing book is saved with updated document fields and then loaded by id
- **THEN** the loaded book equals the saved book for all document fields

#### Scenario: Delete removes the book

- **WHEN** an existing book is deleted
- **THEN** listing no longer includes it and loading that id fails with `not-found`

#### Scenario: Library metadata replace

- **WHEN** library metadata is updated
- **THEN** a subsequent get returns exactly the metadata that was written (full replace)

### Requirement: Typed storage results

Library storage operations SHALL return typed success or failure results. Failure codes MUST include: `permission-required`, `locked-elsewhere`, `not-found`, `corrupted`, `newer-schema`, and `already-exists`. Callers MUST be able to distinguish these codes without inspecting thrown platform errors. Creating a book whose id already exists MUST fail with `already-exists`. Saving or deleting a missing id MUST fail with `not-found`.

#### Scenario: Missing book is not-found

- **WHEN** a caller loads, saves, or deletes a book id that is not in the library
- **THEN** the result is a typed failure with code `not-found`

#### Scenario: Duplicate create is already-exists

- **WHEN** a caller creates a book whose id is already in the library
- **THEN** the result is a typed failure with code `already-exists`

#### Scenario: Corrupted book is corrupted

- **WHEN** stored book data cannot be interpreted as a valid book document
- **THEN** load fails with typed code `corrupted`

#### Scenario: Unsupported newer schema is newer-schema

- **WHEN** stored book data declares a `schemaVersion` greater than the supported version
- **THEN** load fails with typed code `newer-schema`

#### Scenario: Permission required blocks all operations

- **WHEN** the adapter requires permission
- **THEN** every library storage operation fails with typed code `permission-required`

#### Scenario: Lock blocks mutations only

- **WHEN** the adapter reports the library is locked elsewhere
- **THEN** create, save, delete, and library-metadata update fail with `locked-elsewhere`, while list/load/get still succeed

### Requirement: Shared contract suite and memory adapter

The system SHALL provide an in-memory library storage adapter and a shared contract-test suite that exercises the domain API and every typed failure code against that adapter. The suite MUST accept an adapter factory so both the memory adapter and the File System Access adapter can reuse the same cases.

#### Scenario: Memory adapter passes the contract suite

- **WHEN** the contract suite runs with the memory adapter factory
- **THEN** every case passes without skipping a typed failure code

### Requirement: Project module boundary

Library storage code SHALL live under `src/project` and MUST NOT import React or DOM UI modules. Dependency cruiser SHALL keep `src/core` from importing `src/project`.

#### Scenario: Core stays independent of project

- **WHEN** dependency cruiser runs
- **THEN** no `src/core` module depends on `src/project`

### Requirement: File System Access library storage adapter

The system SHALL provide a File System Access library storage adapter that implements the domain library storage API against a user-chosen library directory handle. The adapter MUST pass the shared contract-test suite without skipping a typed failure code. Directory handles and file paths MUST remain adapter-internal and MUST NOT appear on the domain API.

#### Scenario: FSA adapter passes the contract suite

- **WHEN** the contract suite runs with the File System Access adapter factory (including a test double for the directory handle in non-browser environments)
- **THEN** every case passes without skipping a typed failure code

#### Scenario: Domain API stays handle-free

- **WHEN** a caller uses the File System Access adapter through `LibraryStorage`
- **THEN** no method argument or success value exposes a directory handle, file path, or raw file bytes

### Requirement: On-disk library layout and durable book writes

The File System Access adapter SHALL persist library metadata and books using the library folder layout: `library.json` at the library root and `books/<bookId>/book.json` per book. Book writes MUST use a writable stream commit that replaces `book.json` and MUST NOT write a `book.json.bak` backup. Creating a book MUST create its book directory. Deleting a book MUST remove that book's directory contents from the library. `library.json` MUST carry `schemaVersion` (currently 4), a `books` map of book id → `{ status: 'draft' | 'published' }`, a `templates` list of saved layouts `{ id, name, pages: 1 | 2, slots }` in save order, a `printProfiles` list of custom printer profiles and `defaultPrintProfileId` (default `generic`); a file without `schemaVersion` is v0, v0 / v1 files upgrade on read with an empty `books` map, v0–v2 files upgrade with an empty `templates` list and v0–v3 files with no custom profiles and the `generic` default. A file with a newer version MUST fail reads and writes with `newer-schema`, and a file whose `books` map is invalid MUST fail reads and writes with `corrupted`; neither is overwritten. An invalid `templates` or `printProfiles` entry (or a custom profile reusing a built-in id) MUST be dropped on its own (a non-list reads as empty) without failing the read. `library.json` MAY carry `site` `{ title?, author?, intro? }`: on read and write each string is trimmed, inner whitespace collapsed to one space and clipped to 80 / 80 / 160 characters, an empty or non-string value and any other field are absent, and a `site` with no field left is omitted. Creating a library in a folder that already has a `library.json` MUST keep its `books` map, `templates`, `printProfiles` and default. A new book SHALL use the library's default profile (unknown → `generic`) and its bleed and safe margin.

#### Scenario: Create writes library layout files

- **WHEN** a book is created through the File System Access adapter
- **THEN** `books/<bookId>/book.json` exists under the library directory and listing (derived from `books/` directories, not from `library.json`) includes that book id

#### Scenario: Save replaces book.json without a backup

- **WHEN** an existing book is saved through the File System Access adapter
- **THEN** the new content is stored as `book.json` and no `book.json.bak` is written

#### Scenario: Delete removes the book directory

- **WHEN** an existing book is deleted through the File System Access adapter
- **THEN** that book's directory under `books/` is gone and load returns `not-found`

#### Scenario: One invalid template is dropped

- **WHEN** a v3 `library.json` lists three templates and the second has `pages: 3`
- **THEN** the read succeeds with the first and third templates in their order

#### Scenario: Site settings are normalised on read

- **WHEN** `library.json` has `site: { title: '  My\n books ', author: '', theme: 'dark' }`
- **THEN** the read returns `site: { title: 'My books' }`

### Requirement: Draft and published book revisions

A book SHALL be `draft` unless its `library.json` entry says `published`. Publishing a book MUST set its status to `published` and produce a `published.json` revision (`schemaVersion` 1, book id, publish time, a deep copy of the book) that later edits to the draft book never change; publishing again replaces the revision. Unpublishing MUST set the status to `draft` without deleting the revision. A `published.json` document MUST parse through book validation and fail with `newer-schema` or `corrupted` otherwise. The assets needed for the site SHALL be the deduplicated ids, in reading order, of assets the revision shows: cover panels, endpapers when enabled, and every spread's resolved frames (parent, overrides, own); ids missing from the asset map are skipped.

#### Scenario: Later edits leave the revision unchanged

- **WHEN** a book is published and the draft book is then edited
- **THEN** the revision still equals the book as it was at publish time and the status stays `published`

#### Scenario: Site assets come from the revision only

- **WHEN** an asset is in the gallery but placed nowhere in the published revision, or placed only after publishing
- **THEN** it is not among the assets needed for the site, and an asset placed several times is listed once

### Requirement: Published revision storage

`LibraryStorage` SHALL save and load a book's published revision (`savePublished(revision)`, `loadPublished(bookId)`) as `books/<id>/published.json` in the FSA adapter and in memory in the memory adapter; a missing revision loads as `not-found`, an invalid one as `corrupted` or `newer-schema`, and deleting the book deletes its revision.

#### Scenario: Round trip

- **WHEN** a revision is saved and loaded again in either adapter
- **THEN** the loaded revision equals the saved one, and editing the draft book afterwards leaves it unchanged

### Requirement: Worker-backed book load validation

The File System Access adapter SHALL perform parse, validate, and migrate of stored book JSON inside a Web Worker. The main thread MUST NOT run book parse/migrate for loads through this adapter. Parse failures MUST map to the same typed codes as the memory adapter (`corrupted`, `newer-schema`).

#### Scenario: Load validates in a worker

- **WHEN** a stored book is loaded through the File System Access adapter
- **THEN** parse/validate/migrate runs in a Web Worker and a valid book returns as a typed success

#### Scenario: Corrupt file yields corrupted

- **WHEN** `book.json` cannot be interpreted as a valid book document
- **THEN** load fails with typed code `corrupted`

### Requirement: A book's photo list in its own file is read and joined

A `book.json` (version 11) MAY carry `photoList: { count }`: its full tray is then in `books/<bookId>/photos.json` (`{ version: 1, bookId, gallery, assets }`). Without the field the book is complete and any `photos.json` MUST be ignored. With it, load MUST join the list in the worker before validation: the list's order first, then tray photos only `book.json` has; for a photo in both the `book.json` record wins; a list photo named in `removedPhotos` is left out unless `book.json` has it. The list is checked row by row on its own: a row with no valid asset record is dropped, and a list that is missing, not JSON, of another version or another book opens the book with the photos `book.json` has. A list read that fails (permission, disk) MUST fail the load like a failed `book.json` read. The book list does not read `photos.json`.

#### Scenario: A split book opens with its full tray

- **WHEN** `book.json` has `photoList` and its tray photos, and `photos.json` lists every tray photo
- **THEN** load returns the book with the list's tray in the list's order

#### Scenario: A bad row or a broken list does not stop the open

- **WHEN** one row of `photos.json` is invalid, or the file is missing or not JSON
- **THEN** load succeeds without that row (or with only the photos `book.json` has)

#### Scenario: A failed list read fails the open

- **WHEN** `book.json` has `photoList` and reading `photos.json` fails with an error other than not-found
- **THEN** load fails with that error and nothing is written

### Requirement: A book is saved as a small book.json and its photo list

The FSA adapter's `saveBook` / `createBook` SHALL write `photos.json` (the whole tray) first and `book.json` second: a whole version 11 book with only the photos it uses and `photoList: { count }`. Both are serialised before either opens; a failed list write MUST fail the save with `book.json` untouched. Both adapters SHALL return the book they were given.

#### Scenario: A failed list write loses nothing

- **WHEN** a save with a changed tray fails while writing `photos.json`
- **THEN** the save fails, `book.json` and `photos.json` are as before, and a reopen returns the previous book

### Requirement: The photo list is written only when the tray changed

`saveBook` SHALL write `photos.json` only when the book's `gallery` or `assets` is another object than at that adapter's last load of a `book.json` with `photoList` (list joined or lost) or its last finished write of the book. A book loaded from a `book.json` without `photoList` (an old library) MUST be split at its first save and never on open; `createBook` always writes both files.

#### Scenario: A page edit leaves the list alone

- **WHEN** a book with 8,333 tray photos is loaded and saved after a crop change on a page
- **THEN** only `book.json` is opened and written, under 100 KB, and a reopen returns the edited book with its full tray

#### Scenario: A lost list is not overwritten by a shorter one

- **WHEN** a book whose list was lost on open is saved with the same tray
- **THEN** `photos.json` is not written; a save after the tray changed writes that tray

#### Scenario: A tray photo the list does not hold stays in book.json

- **WHEN** a book opened with its list lost, unreadable as a list, or without a row for a tray photo is saved with the same tray, after that photo was taken off its page
- **THEN** `book.json` keeps that photo in `gallery` and `assets` until the list is written, so a reopen still has it in the tray

#### Scenario: An older list does not hold a photo whose record changed

- **WHEN** `photos.json` is older than `book.json` (a lagging sync) and has another record for a page photo, and that photo is taken off its page and the book saved with the same tray
- **THEN** the list row does not count as holding the photo (a row holds it only when `book.json` has no record for that id or the same record), so `book.json` keeps the newer record and a reopen has it

#### Scenario: A failed book.json write keeps the list alone on retry

- **WHEN** a save that does not write `photos.json` fails while writing `book.json`, and the same book is saved again
- **THEN** the retry does not write `photos.json` either

#### Scenario: The twin of a removed file stays in the tray

- **WHEN** one of two tray photos of the same file is removed and the book is saved and reopened
- **THEN** the other photo is still in the tray (`book.json` keeps tray photos that match a `removedPhotos` row)

#### Scenario: An old library is split at its first save

- **WHEN** a book from a `book.json` without `photoList` is opened and then saved
- **THEN** the open writes nothing, the save writes `photos.json` then a small `book.json`, and a reopen returns the same book

### Requirement: A lost photo list is said on open

When `book.json` has `photoList` and the list is missing, not JSON, of another version or of another book, the load SHALL mark the book (worker reply `listLost: true`, kept on the main thread's book), and the editor SHALL open it with one line on the table's status line: "The photo list could not be read. Photos on your pages are safe." (it takes the place of the open's `Book restored…` sentence). A book without `photoList`, or whose list was read, SHALL open without it.

#### Scenario: A lost list opens with the line and the tray fills again

- **WHEN** a book whose `book.json` has `photoList` opens and `photos.json` is not there
- **THEN** the line shows on the table, the folder rescan fills the tray again, and every photo has its date

### Requirement: Book serialization cost is benchmarked

The system SHALL include a vitest bench that serializes a 1000-asset book (same scale as the large-book core fixture) and records a time budget for that serialization. The bench MUST fail when the budget is exceeded. It SHALL also bench a page-edit save of a book with 8,333 tray photos: the whole book (the single-file save) against the small `book.json`, and MUST fail when the small file is 100 KB or more.

#### Scenario: Serialize 1000-asset book within budget

- **WHEN** the serialization bench runs against a 1000-asset book
- **THEN** serialization completes within the recorded budget

### Requirement: PDF export write

The system SHALL write an exported PDF to `<library folder>/exports/<name>`, creating `exports/` when absent and replacing a file of the same name, outside the handle-free `LibraryStorage` API. The name SHALL be `{slug(title)}-{preset id | {w}x{h}cm}.pdf`. A failed write SHALL return `access` (NotAllowedError, SecurityError), `full` (QuotaExceededError) or `other`.

#### Scenario: Same name replaces

- **WHEN** a PDF is exported twice under the same name
- **THEN** `exports/` holds one file with the second bytes

### Requirement: Reads survive an overlapping write

A library folder file read (`library.json`, `book.json`, `photos.json`, `published.json`) that overlaps a write to the same file (autosave, a settings commit, a second tab) SHALL return the whole old or whole new content, not fail with `NotReadableError`; it fails only when the file keeps changing across 4 reads.

#### Scenario: Write commits between snapshot and read

- **WHEN** a read takes its file snapshot and a write to that file commits before the read finishes
- **THEN** the read returns the newly written text

### Requirement: Library writes from two tabs keep both

A write of `library.json` SHALL apply its change (add, replace or remove one entry, set one field) to the file as read inside the write, and the FSA adapter MUST run that read-modify-write under one cross-tab lock per library folder, so a change saved in one tab never removes one saved in another tab on the same library. After a write, the other tabs on that library SHALL show the stored templates, print profiles and site settings without a reload.

#### Scenario: Two tabs save a template each

- **WHEN** tab 1 (book A) saves template "T1" and then tab 2 (book B, same library) saves "T2"
- **THEN** `library.json` holds both, tab 1 lists both without a reload, and both survive a reload

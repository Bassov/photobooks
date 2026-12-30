# session-state Specification

## Purpose

Defines disposable per-browser session state: remembering exactly one library directory handle across reloads and enforcing a single exclusive writer per book via locks, with typed results shared by memory and browser adapters.

## Requirements

### Requirement: Domain session state API

The system SHALL expose a domain session-state API that remembers and recalls exactly one library directory handle (stable library id), peeks the stored handle without requiring permission, clears the remembered handle, stores and recalls the last active book id (and the single library id), and acquires/releases an exclusive per-book lock. The API MUST NOT list multiple libraries, ordered recents, or remove-recent. The API MUST NOT expose IndexedDB keys, Web Lock names, or raw storage bytes. Directory handles MAY appear only as opaque platform handle values on this API (not on `LibraryStorage`). Callers MUST treat results as typed success or failure codes for the failure modes this capability defines.

#### Scenario: Empty session has no remembered handle

- **WHEN** a new session state is created
- **THEN** recalling the library handle fails with typed code `not-found`

#### Scenario: Remember then recall round-trip

- **WHEN** a library directory handle is remembered and then recalled
- **THEN** the recalled handle refers to the same directory that was stored

#### Scenario: Clear removes the remembered handle

- **WHEN** the remembered library handle is cleared
- **THEN** a subsequent recall fails with typed code `not-found`

### Requirement: Exclusive per-book lock

Session state SHALL provide exclusive lock acquire and release for a book id. A successful acquire MUST keep the lock held until release. Trying to acquire while another holder already has the lock MUST fail with typed code `locked-elsewhere` without waiting indefinitely.

#### Scenario: Acquire then release allows a second acquire

- **WHEN** a caller acquires a lock for a book id and then releases it
- **THEN** another acquire for the same book id succeeds

#### Scenario: Concurrent hold is locked-elsewhere

- **WHEN** one caller holds a lock for a book id
- **THEN** a second acquire for that book id fails with typed code `locked-elsewhere`

### Requirement: Typed session results

Session-state operations SHALL return typed success or failure results. Failure codes used by this capability MUST include at least `not-found`, `locked-elsewhere`, and `permission-required`. Callers MUST be able to distinguish these codes without inspecting thrown platform errors.

#### Scenario: Missing handle is not-found

- **WHEN** a caller recalls or clears a library id that has no remembered handle
- **THEN** the result is a typed failure with code `not-found`

#### Scenario: Permission required when handle access is denied

- **WHEN** the browser adapter detects that a remembered directory handle cannot be used without permission
- **THEN** recall fails with typed code `permission-required`

### Requirement: Shared contract suite and adapters

The system SHALL provide an in-memory session-state adapter and a browser adapter (IndexedDB for the single library handle and active ids, Web Locks for book locks). Both MUST pass a shared contract-test suite that exercises remember/recall/clear, peek (including not-found and handle available without permission), active id store/recall, reserved-key rejection, single-library migration from legacy recents when present, and lock acquire/release including every typed failure code this capability requires. The suite MUST accept an adapter factory so both adapters reuse the same cases.

#### Scenario: Memory adapter passes the contract suite

- **WHEN** the contract suite runs with the memory adapter factory
- **THEN** every case passes without skipping a typed failure code

#### Scenario: Browser adapter passes the contract suite

- **WHEN** the contract suite runs with the browser adapter factory (including test doubles for IndexedDB and Web Locks in non-browser environments)
- **THEN** every case passes without skipping a typed failure code

### Requirement: Project module boundary

Session-state code SHALL live under `src/project` and MUST NOT import React or DOM UI modules. Dependency cruiser SHALL keep `src/core` from importing `src/project`.

#### Scenario: Core stays independent of project

- **WHEN** dependency cruiser runs
- **THEN** no `src/core` module depends on `src/project`

### Requirement: Active library and book ids in session state

Session state SHALL store and recall the last active library id (the single library) and book id for this browser profile. Clearing the active book id MUST leave the library id unchanged when still set. Missing values MUST be distinguishable from set values without throwing.

#### Scenario: Persist active ids

- **WHEN** the active library id and book id are set and then recalled
- **THEN** the recalled ids match what was stored

#### Scenario: Clear active book only

- **WHEN** an active library id and book id are set and the active book id is cleared
- **THEN** recalling returns the same library id and no book id

### Requirement: Reserved session storage keys

The browser session-state adapter MUST reserve IndexedDB keys used for active ids and any legacy migration markers so they cannot be overwritten as library handle keys. Remembering or clearing a library handle MUST reject reserved keys with a typed failure and MUST NOT overwrite those records. After migration, the adapter MUST NOT maintain an ordered `__recents` list as product state.

#### Scenario: Remember rejects reserved key

- **WHEN** `rememberLibraryHandle` is called with a reserved session key
- **THEN** the call fails with a typed failure and the reserved record is unchanged

#### Scenario: Clear rejects reserved key

- **WHEN** `clearLibraryHandle` is called with a reserved session key
- **THEN** the call fails with a typed failure and the reserved record is unchanged

### Requirement: Peek stored library handle without permission

Session state MUST expose a peek of a remembered library directory handle that returns the opaque stored handle without requiring readwrite permission. Peek MUST still fail with `not-found` when no handle is stored. Callers MUST use peek only for identity comparisons such as `isSameEntry`; open and list paths MUST keep using permission-gated recall.

#### Scenario: Peek returns handle when permission is not granted

- **WHEN** a library handle is remembered and readwrite permission is not granted
- **THEN** peek succeeds with that opaque handle while recall fails with `permission-required`

#### Scenario: Peek missing is not-found

- **WHEN** no handle is stored for a library id
- **THEN** peek fails with typed code `not-found`

### Requirement: Single library handle and legacy recents migration

Session state SHALL remember at most one library directory handle plus an optional display label (folder name). Replacing the handle (change library) MUST overwrite the previous handle. When opening an existing IndexedDB that still has a legacy ordered `__recents` list, the browser adapter MUST adopt the most recent entry’s handle as the single library, drop other remembered handles and the recents list, and keep a usable active book id when still valid for that library.

#### Scenario: Change library replaces the handle

- **WHEN** a library handle is already remembered and a different directory handle is remembered successfully
- **THEN** recall returns the new handle and the previous handle is no longer stored

#### Scenario: Legacy recents migrate to the most recent

- **WHEN** IndexedDB contains a legacy `__recents` list with multiple entries and matching handles
- **THEN** after open, recall returns the most recent entry’s handle and listing multiple recents is not part of the API

### Requirement: Blocked or failing browser storage

The browser session-state adapter MUST NOT throw when IndexedDB is blocked or fails. Operations that return a typed result MUST fail with code `storage-unavailable`; label and active-id reads MUST return their empty values. A failed restore caused by `storage-unavailable` MUST keep the persisted ids and show a readable storage error with a retry action on the welcome screen.

#### Scenario: Handle read fails with storage-unavailable

- **WHEN** IndexedDB rejects while recalling or peeking the library handle
- **THEN** the result is a typed failure with code `storage-unavailable` and nothing is thrown

#### Scenario: Blocked IndexedDB shows retry on home

- **WHEN** the app starts with IndexedDB blocked
- **THEN** the welcome screen shows a storage error and a Retry control, and Retry restores normally once storage works

### Requirement: Library folder label

Session state SHALL expose the remembered library’s display label (the directory handle’s folder name when known) for UI that shows the current library “path”. Missing label MUST be distinguishable without throwing.

#### Scenario: Label round-trip

- **WHEN** a library handle is remembered with label `Trip`
- **THEN** callers can read label `Trip` while the handle remains stored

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

### Requirement: A book made from a folder starts empty

A book made from a chosen or dropped photo folder SHALL open with its empty pages while the folder is read into the tray (its `Reading photos` line); the app MUST NOT place a photo of it, when the read ends or when a reload reads it on, and shows no making for it. Edits made during the read SHALL be kept. Filling is the tray's `Fill empty frames`.

#### Scenario: Forty photos, nothing placed

- **WHEN** a book is made from a folder of 40 photos and the read ends
- **THEN** the tray holds 40 photos, no frame holds one, and Undo is off

#### Scenario: A photo placed during the read, then a reload

- **WHEN** the person places one photo while the folder is read, then reloads
- **THEN** the read goes on and, once it ends, that photo is the only one placed

#### Scenario: A book an earlier version left in its making

- **WHEN** a book whose folder binding an earlier version marked as an unfinished making opens
- **THEN** the folder reads on as a plain read, the mark ends, and no frame gets a photo

### Requirement: One consistent open-session phase

The project session SHALL be in exactly one phase at a time: restoring, unsupported, no library, access required, library, book blocked, book open, session-only or switching. After every public session call settles, its snapshot MUST be consistent with that phase. This includes failed or cancelled calls.

#### Scenario: Locked elsewhere is not an open book

- **WHEN** a tab activates a book whose lock another tab holds
- **THEN** the snapshot has `accessPhase` `locked-elsewhere`, `bookId` null and `blockedBookId` set to that book

#### Scenario: Random call sequences stay consistent

- **WHEN** any sequence of public session calls runs against memory fakes, including picker cancel, permission denied, locked elsewhere, flush error and folder missing
- **THEN** every settled snapshot holds: an open book id implies an open library, the library surface implies a library id, and `restorePending` is true only while restoring

### Requirement: A book from a folder opens at its first photo

Making a book from a chosen or dropped folder SHALL make and open the book as soon as the worker walk meets the folder's first importable photo (not hidden, a JPEG / PNG / WebP name); the walk SHALL go on behind the open editor and hand its files to the read in portions, the tray's count being the photos found so far, never all files, and never going down. A folder whose walk ends without one SHALL leave no book and show today's no-photos answer. While nothing is found, Start SHALL say the folder is being looked through and that no book is made until a photo is found. A walk that fails after the book opened SHALL keep the photos read, say `Could not read photo folder` and leave the read's mark, so a reload reads on.

#### Scenario: A walk that never ends after its first photo

- **WHEN** a folder's walk finds its first photo and then never ends
- **THEN** the book is made and the editor is open

#### Scenario: No photo in the folder

- **WHEN** a folder's walk ends without an importable photo
- **THEN** no book and no binding is written and Start shows the no-photos answer

#### Scenario: Access withdrawn in the walk

- **WHEN** the walk fails after the book opened
- **THEN** the photos read stay, the status says `Could not read photo folder` and the read's mark stays

#### Scenario: Thousands of files

- **WHEN** a book is made from a folder of 12,300 files of which 8,333 are photos and the read ends
- **THEN** the tray holds the same 8,333 photos as a full walk first would give, and its count rose to 8,333 without going down

### Requirement: Edit journal

Each edit of a library book held by this tab SHALL be written, without the edit waiting, into an IndexedDB record of its own database (`photobooks-journal`), one per library folder and book: the small `book.json` of the newest edit and the disk state (hash of the `book.json` text read or written) it follows from; after a re-grant the edits SHALL follow from the state the open read. Each library folder SHALL have a journal name of its own (an id kept next to the folder's handle, matched with `isSameEntry`), so a copy of a library folder never takes or drops another folder's records; a folder is read and named inside one Web Lock, so two tabs that name a new folder at once get one name. Open, Duplicate, a shelf rename and Remove SHALL see every record of the book in both stores (the database and `localStorage`) under every folder name. A record of the book under another folder's name (the folder moved, its drive letter changed, or a copy), a page leave's included, SHALL be asked about, never applied; an answer there MUST NOT delete it, and the same write is not asked about again in that folder. A finished save that covers it SHALL remove it, also after a failed write; a save with newer edits after it SHALL give it the new disk state; a failed write SHALL be tried again by itself. On open the disk SHALL be read first and the record's read SHALL be awaited however long it takes (no record is written meanwhile); a read that fails MUST NOT put over or delete the record. A record that follows from exactly that state, with nothing of the book edited since the open (photos a folder read adds to the tray, and what it reads of a photo's file — size, pixels, hash, date, orientation and the rest of its head — are no edit), SHALL be applied (joined with the tray as it is, keeping what the folder read knows of each photo's file now) and saved; any other record MUST NOT overwrite the disk: it SHALL be set aside under a `found:` key of its own (the one kind of set-aside key; none overwrites another; an older build's `aside:` key is read once and moved there, and one whose `found:` copy is there already is asked about once, through that copy) and the person SHALL be asked in the kit's dialog whether to keep the edits as a copy of the book (a new book) or discard them; only a press on Discard drops them, closing the dialog (Esc) asks again at the next open, and the first focus is on Keep as a copy. When the edits cannot be set aside (a full browser storage), one status line SHALL say they are kept in this browser. A `localStorage` record of a page leave written before the database answered MUST NOT shadow the database's record; one that differs from it, or from the disk's book, only by tray photos goes without a question. A record this build cannot read (another version's, or a book of a newer schema) SHALL be kept under a `found:` key nothing overwrites and the person told; it MUST NOT be deleted before that copy has committed, and such keys are read again at every open, and a build that reads the record asks about it. A damaged `found:` record (of no version, or of a readable shape whose book text is broken) SHALL be asked about: Keep leaves it for the next open, Discard drops it; a broken book text is told of once, at the open that sets it aside. A record is removed from where it was only once its copy under such a key has committed, and a check whose book was left meanwhile moves nothing more. Duplicate and a shelf rename SHALL use the record as the leave copy was used; a leave record written before the database answered MUST NOT shadow the database's there either, and a rename MUST keep the record where it lives (`localStorage` for a folder the journal could not name). A failing, full or blocked database MUST NOT stop editing, the save to disk, or a delete, rename or duplicate. A full-book leave copy an older build left SHALL be taken once. Deleting a book SHALL delete its records and the answers about them, and drop folder names no record uses any more and no open page holds: each page holds a shared Web Lock on every folder name it uses for as long as it lives, taken inside the naming lock.

#### Scenario: A killed page keeps its edit

- **WHEN** the page's process ends right after an edit, before the save reached the disk
- **THEN** opening the book again shows the edit and saves it

#### Scenario: A disk that moved on wins

- **WHEN** the book's `book.json` was written elsewhere (another computer, a cloud copy, another tab or browser) after this browser's record
- **THEN** the book opens as on disk, nothing is written over it, and the question offers Keep as a copy and Discard

#### Scenario: A slow journal read is no missing record

- **WHEN** the journal's database answers the open's read only after a busy second, or a folder read adds or measures photos meanwhile (their size, pixels, date or orientation)
- **THEN** the record is still applied with what the read measured, and no question is asked

#### Scenario: A copied library folder

- **WHEN** a book with an unsaved record in one library folder is opened or removed in a copy of that folder
- **THEN** the copy asks about that record but neither applies nor deletes it, and the first folder still recovers it

#### Scenario: A folder picked again under another handle

- **WHEN** the library folder comes back under another drive letter or path and is picked again, with an unsaved record (in the database or a page leave's) under its old name
- **THEN** the book opens as on disk and the record is asked about, never applied by itself

#### Scenario: Two tabs name a new folder at once

- **WHEN** two tabs of a restored browser open the same new library folder at the same time
- **THEN** both journal under one folder name, and an edit either one made before a crash is found at the next open

#### Scenario: Edits that cannot be set aside

- **WHEN** the disk moved on and the browser storage is too full to set the newer edits aside
- **THEN** the book opens as on disk and one status line says the edits are kept in this browser

#### Scenario: A book removed while another tab has another folder open

- **WHEN** a book is removed in one tab while a second tab is open on a book of another library folder that has no record yet, and that tab then edits and its page dies before the save
- **THEN** that folder keeps its journal name, and the edit comes back at the next open with no question

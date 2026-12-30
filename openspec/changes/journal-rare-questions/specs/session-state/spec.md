## MODIFIED Requirements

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

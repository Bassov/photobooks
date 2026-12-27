## MODIFIED Requirements

### Requirement: One durable photo folder per book

A book SHALL have at most one photo folder (its photo source root). Choosing a folder MUST keep the `FileSystemDirectoryHandle`, persist it in IndexedDB keyed by `sourceRootId` (separate store from library handles) after the first yielded import batch (not only after the full folder finishes), register that root with the FSA asset-source adapter, and write `sourceRootId` + `relativePath` (and size/mtime/hash as available) on imported assets. If that IndexedDB write fails, the import MUST still attach every file of the folder, keep the root bound for the session, and show a status that the folder must be added again after reload. Change photo folder… MUST confirm, then replace the book's photo root (prior root association and gallery assets from that root are cleared) rather than adding a second root. Product UI MUST NOT use `showOpenFilePicker` or hidden file inputs for import.

Beside its photo folder a book MAY keep relink folders: Relink of photos found through Look in another folder… MUST persist that folder's handle in the same store under the relink's own `sourceRootId` (the relinked assets carry it); looking alone persists nothing. Opening the book MUST restore each relink folder its gallery's assets name: granted, a photo whose file by `relativePath` matches size and mtime is present; a gone handle or an unreadable or different file leaves that photo missing. A relink folder never becomes the photo folder, never imports its other files, and Change photo folder… keeps it.

#### Scenario: Pick persists handle and identity

- **WHEN** the user chooses a photo folder for a book and the first import batch has yielded
- **THEN** the directory handle is stored under the book's `sourceRootId` and imported assets carry that root id plus relative paths

#### Scenario: Change replaces the root

- **WHEN** the book already has a photo folder and the user confirms Change photo folder… then picks another folder
- **THEN** the book is bound to the new root only (one `sourceRootId`) and prior gallery assets from the old root are removed

#### Scenario: Relinked photos survive a reload

- **WHEN** the user relinks missing photos from another folder and the book is opened again with that folder readable
- **THEN** the relinked photos are present and only the photos still not found count as missing

#### Scenario: A relink folder that is gone

- **WHEN** a relink folder (or the relinked file in it) is gone when the book opens
- **THEN** its relinked photos count as missing and the other folders' photos are present

### Requirement: Photo-folder permission re-grant

After reload, the editor SHALL restore the book's photo-folder handle and call `queryPermission({ mode: 'read' })`. When granted, originals resolve with no picker. When the permission state is `prompt`, chrome MUST expose one activation control ("Allow access to \<folder\>") that calls `requestPermission({ mode: 'read' })` before offering a new directory picker. When that request is refused, the folder MUST stay withheld, not missing: chrome says that access to \<folder\> was refused and the files are still there, keeps the control, counts none of its photos missing, and a folder check (check for new photos, check the folder again) asks again instead of reading. A missing handle MUST fall through to the existing missing-assets / relink UX. This control is distinct from library `readwrite` re-grant. A relink folder in `prompt` is withheld the same way through the same control: one activation asks for the photo folder first, then once for each withheld relink folder, and a refusal stops the asks after it.

#### Scenario: Granted photo root needs no picker

- **WHEN** a book with a stored photo-folder handle reloads and `queryPermission` is `granted`
- **THEN** originals resolve via handle and relative path without showing a directory picker

#### Scenario: One-click photo re-grant

- **WHEN** restore finds `prompt` for the photo folder and the user activates Allow access to \<folder\>
- **THEN** the system calls `requestPermission({ mode: 'read' })` and, when granted, resumes resolving originals

#### Scenario: One click asks for a relink folder too

- **WHEN** restore finds `prompt` for the photo folder and a relink folder and the user activates Allow access once
- **THEN** each folder is asked for once and, when both are granted, the relinked photos are present too

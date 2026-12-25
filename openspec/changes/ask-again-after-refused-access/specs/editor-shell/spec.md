## MODIFIED Requirements

### Requirement: Photo-folder permission re-grant

After reload, the editor SHALL restore the book's photo-folder handle and call `queryPermission({ mode: 'read' })`. When granted, originals resolve with no picker. When the permission state is `prompt`, chrome MUST expose one activation control ("Allow access to \<folder\>") that calls `requestPermission({ mode: 'read' })` before offering a new directory picker. When that request is refused, the folder MUST stay withheld, not missing: chrome says that access to \<folder\> was refused and the files are still there, keeps the control, counts none of its photos missing, and a folder check (check for new photos, check the folder again) asks again instead of reading. A missing handle MUST fall through to the existing missing-assets / relink UX. This control is distinct from library `readwrite` re-grant.

#### Scenario: Granted photo root needs no picker

- **WHEN** a book with a stored photo-folder handle reloads and `queryPermission` is `granted`
- **THEN** originals resolve via handle and relative path without showing a directory picker

#### Scenario: One-click photo re-grant

- **WHEN** restore finds `prompt` for the photo folder and the user activates Allow access to \<folder\>
- **THEN** the system calls `requestPermission({ mode: 'read' })` and, when granted, resumes resolving originals

#### Scenario: Refused re-grant can be asked again

- **WHEN** the user refuses the request from Allow access to \<folder\>
- **THEN** chrome says access to \<folder\> was refused, the control stays, no photo of the folder is counted missing, and the next press or folder check calls `requestPermission({ mode: 'read' })` again

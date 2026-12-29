## ADDED Requirements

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

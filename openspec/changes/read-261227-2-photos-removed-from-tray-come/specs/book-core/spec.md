## ADDED Requirements

### Requirement: Photos removed from the book stay out

The book SHALL keep an optional `removedPhotos` list (folder, path, size and date) of the folder files the user removed from the tray; a rescan of the folder (opening the book, Allow access, Check for new photos) SHALL NOT add such a file again, while the same path with another size or date is a new photo. Removals the app makes itself (vanished files, failed decodes, a folder change) add no row. Change photo folder… SHALL forget the rows of the folder it leaves or picks again. A book without the field reads as an empty list; Undo and Redo do not change the list.

#### Scenario: Removed photo stays out on rescan

- **WHEN** the user removes `b.jpg` from the tray and the book's folder, still holding `b.jpg`, is read again
- **THEN** the gallery has no photo of `b.jpg`

#### Scenario: Same folder chosen again brings it back

- **WHEN** the user chooses the same folder by Change photo folder…
- **THEN** the list forgets that folder's rows and `b.jpg` is in the tray again

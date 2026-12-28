## ADDED Requirements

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

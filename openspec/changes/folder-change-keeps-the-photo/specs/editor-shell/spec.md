## ADDED Requirements

### Requirement: Folder change keeps each placed photo's file

When a folder is read (Change photo folder…, a restore), a file at an existing asset's relative path SHALL be that asset only when the asset belongs to the same folder, or records the same size and modification time; the asset is then read from the new folder, also after a reload. Any other file at that path MUST become a new gallery photo: the placed photo keeps its own source, or reads missing once its folder is no longer readable. Pairing MUST NOT require the same folder (a moved or copied folder reattaches).

#### Scenario: Another file of the same name

- **WHEN** Change photo folder… picks a folder whose file at a placed photo's path differs in size or date
- **THEN** that file is a new tray photo, and the page and the PDF show the placed photo or report it missing, never the other file

#### Scenario: The same folder elsewhere

- **WHEN** Change photo folder… picks the same files (size and date) at another place
- **THEN** every placed photo keeps its id, is read from the new folder, and none reads missing after a reload

## MODIFIED Requirements

### Requirement: Referential invariants at parse

After successful shape validation, the system SHALL empty every image frame (local copies included), cover panel and endpaper whose photo id is absent from `assets`, and report how many distinct photos it emptied; it SHALL then reject documents that violate: (1) every frame `assetId` exists in `assets`; (2) every placed `assetId` appears in `gallery`; (3) every gallery id exists in `assets`; (4) gallery ids are unique. Serializing a book SHALL apply the same emptying, so a written book never carries a dead photo reference.

#### Scenario: Dangling frame asset emptied

- **WHEN** an image frame, cover panel or endpaper references an asset id absent from `assets`
- **THEN** parse succeeds with that photo removed from it, everything else as given, and the count of emptied photos reported

#### Scenario: Placed asset missing from gallery rejected

- **WHEN** a frame references an asset present in `assets` but absent from `gallery`
- **THEN** parse fails

#### Scenario: Duplicate gallery id rejected

- **WHEN** `gallery` contains the same asset id more than once
- **THEN** parse fails

## ADDED Requirements

### Requirement: Undo and Redo never restore a removed photo

Undo and Redo SHALL restore a snapshot with every photo absent from the current `assets` emptied from its frames, cover and endpapers, so no sequence of edits, removals, Undo and Redo leaves a dead photo reference in the book.

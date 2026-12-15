## ADDED Requirements

### Requirement: One consistent open-session phase

The project session SHALL be in exactly one phase at a time: restoring, unsupported, no library, access required, library, book blocked, book open, session-only or switching. After every public session call settles, its snapshot MUST be consistent with that phase. This includes failed or cancelled calls.

#### Scenario: Locked elsewhere is not an open book

- **WHEN** a tab activates a book whose lock another tab holds
- **THEN** the snapshot has `accessPhase` `locked-elsewhere`, `bookId` null and `blockedBookId` set to that book

#### Scenario: Random call sequences stay consistent

- **WHEN** any sequence of public session calls runs against memory fakes, including picker cancel, permission denied, locked elsewhere, flush error and folder missing
- **THEN** every settled snapshot holds: an open book id implies an open library, the library surface implies a library id, and `restorePending` is true only while restoring

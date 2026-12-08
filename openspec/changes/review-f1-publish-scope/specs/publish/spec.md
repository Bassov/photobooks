## MODIFIED Requirements

### Requirement: Ordered incremental upload plan

The system SHALL plan an upload from the exported files and the last remote manifest (`key → sha256`): put exactly the new or changed keys — assets first, then JSON, then HTML — then delete keys that are only remote and not in the run's keep set. A published book other than the open one whose page the build cannot fill (a shown photo without a hash or derivative) and whose page is already remote MUST be carried: its local page files are not put, and its remote page files plus every remote key outside `books/` are kept. The done line names the open book after "N removed".

#### Scenario: Pages after their assets

- **WHEN** a plan includes HTML pages
- **THEN** every asset or JSON put precedes every HTML put, and deletes come last

#### Scenario: Another book's unreadable photos stay online

- **WHEN** books A and B are published, then B is published again while A's photos cannot be read
- **THEN** no key of A is deleted, A's page is not overwritten, and the done line reads "N removed from “B”"

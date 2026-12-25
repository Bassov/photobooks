## ADDED Requirements

### Requirement: The root opens Polka

`/` SHALL mount the Polka interface on every load. A `ui` parameter in the address SHALL be ignored, and a remembered interface choice (`localStorage['photobooks.ui.tree.v1']`) SHALL be removed at start and never read.

#### Scenario: A clean profile

- **WHEN** `/` is opened in a profile with nothing stored
- **THEN** Polka's Start is shown

#### Scenario: A profile that remembered the old interface

- **WHEN** `/` or `/?ui=old` is opened in a profile whose `photobooks.ui.tree.v1` reads `old`
- **THEN** Polka is shown and `photobooks.ui.tree.v1` is no longer stored

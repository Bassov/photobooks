## MODIFIED Requirements

### Requirement: Desktop folder drop on the filmstrip

A photo folder dropped from the desktop onto the dock SHALL be imported through the same path as "Choose photo folder" (replace confirm when a folder is bound). Loose files MUST NOT be imported and MUST set the status "Drop a folder — Polka adds folders, not single photos". Only read-only directory handles are accepted.

#### Scenario: Loose file dropped

- **WHEN** a single photo file is dropped on the dock
- **THEN** nothing is imported and the status explains that folders are required

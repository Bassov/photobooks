## ADDED Requirements

### Requirement: A rescan reads the dates an earlier read never read

After a folder rescan's priority phase, the system SHALL run the JPEG head pass for every photo of the open book in that folder (tray, then photos only on pages) whose asset record has no `meta`, in the background, in slices of one import batch with a paint between slices, and SHALL stop at the next slice once the run is cancelled. It MUST NOT write `photos.json`.

#### Scenario: A reload in the middle of a read

- **WHEN** a read of 200 dated JPEGs is cut short by a reload after 96 and Polka reads on
- **THEN** all 200 photos carry their `capturedAt` and `meta.camera`

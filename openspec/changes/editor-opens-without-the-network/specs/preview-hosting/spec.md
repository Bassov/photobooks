## ADDED Requirements

### Requirement: The editor's opening is fetched ahead

Once Start knows the library folder and the page is idle, the app SHALL fetch into the HTTP cache, without starting them, the files the choice of a photo folder needs before the editor shows (the folder walk, photo, JPEG head and derived-cache worker files and the cover's italic font). Production and preview hosts SHALL serve the hashed build files under `/assets/` with `Cache-Control: public, max-age=31536000, immutable`, and the Vite preview server used by automated tests SHALL send the same value.

#### Scenario: Slow network after Start is idle

- **WHEN** the library is chosen, the page has gone idle, every request then takes one second, and the user chooses a photo folder
- **THEN** the editor with its tray is usable within the choice's 500 ms budget and none of those files is asked for over the network

## MODIFIED Requirements

### Requirement: Export site from the editor

The editor top bar SHALL show an "Export site" pill (after Settings, before Publish) that opens a dialog (Options → Running → Done / Failed) and writes the site into `<chosen folder>/dist/` through the export worker. Export SHALL freeze the open book with `publishBook` at the moment Export is pressed (library-backed: `library.json` and `published.json` saved) and export it with the other published revisions, with web derivatives of every shown photo (a photo without `contentHash` is hashed from its source bytes during the run); edits made during the run go into the next export. One export runs at a time, and Export site is disabled while Publish runs; the running dialog can be hidden (Hide, Esc, outside click) and the pill then shows `NN%` over a fill, "Exported" for 4 s, or "Failed" until opened. The pill keeps the width of its rest content in every state (icon-only below 1360 px), its accessible name stays "Export site", and a status region announces progress at most every 10 %. The chosen folder handle SHALL be remembered per library in the session IndexedDB and readwrite permission re-requested on Export. Nothing is uploaded.

#### Scenario: Export while editing

- **WHEN** the user picks a folder, presses Export, hides the dialog and drags a frame while the export runs
- **THEN** `dist/index.html` is written with only published books, `dist/assets/` holds a file for every placed photo (also photos with no `contentHash`), the pill rect is the same in idle, running and done, and the drag has no long animation frame from our code

#### Scenario: Export again

- **WHEN** the same unchanged book is exported twice into the same folder
- **THEN** the second `dist/` is byte-identical to the first

#### Scenario: Foreign dist

- **WHEN** the chosen folder holds a `dist/` that is not a Polka export
- **THEN** the dialog shows the "isn't a Polka export" text, its primary action goes back to choosing a folder, and the foreign `dist/` is unchanged

### Requirement: Site settings in export and publish

Export site and Publish SHALL build every page from the library's `site` settings (title, else "Polka"; author; intro). Publish SHALL add the canonical `url` from Hosting's `publicBaseUrl` without a trailing slash; Export to a folder has no url. Without site settings the output SHALL equal the title-only default.

#### Scenario: Exported home uses the site settings

- **WHEN** a library with `site: { title: 'Alps & Sea', author: 'Ann' }` is exported
- **THEN** the home `<title>` names "Alps & Sea" and its lead reads "Books by Ann."

### Requirement: Settings → Site edits the site settings

Settings → Site SHALL edit Site title, Author (≤ 80) and Intro (≤ 160, one paragraph, live `n / 160` counter) in place: blur or Enter commits, Esc reverts to the stored value and keeps focus. An empty field SHALL show the site's fallback as its placeholder. The editor Preview and a session-only export SHALL use the current settings; typing SHALL re-render only the Settings section.

#### Scenario: Enter commits, Esc reverts

- **WHEN** the user types "Ann" in Author and presses Enter, then types "Bo" and presses Esc
- **THEN** the stored author is "Ann", the field shows "Ann" and keeps focus

#### Scenario: Empty fields show the fallbacks

- **WHEN** no site settings are set
- **THEN** the placeholders read "Polka", "Your name" and "A line or two about your books", and the counter `0 / 160`

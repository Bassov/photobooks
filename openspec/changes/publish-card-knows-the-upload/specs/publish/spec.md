## MODIFIED Requirements

### Requirement: Publish from the editor

The editor top bar SHALL end with a "Publish" pill (after Export site) that keeps its label and its rest width in every state: idle "Publish", running `NN%` over a fill, a check for 4 s when done, a warning until opened when failed; its accessible name stays "Publish" and a status region announces progress at most every 10 %. Only one site job runs at a time: Publish is disabled while Export site runs and Export site while Publish runs. The pill opens a dialog: with no stored hosting it only offers "Open Settings → Hosting", which opens Settings on the Hosting section; otherwise Publish freezes the open book with `publishBook` (library-backed: `published.json` saved then) and runs the publish worker. Once the worker reports the upload done, one `library.json` write marks the book `published` and records every still-published book of the uploaded site online at the hosting `publicBaseUrl`, before Done shows; a failed upload writes neither. The Publish card says the book "is at" the hosting address only while that record names the hosting's current address. A record that is not saved after the upload (the library locked elsewhere, quota, a revoked permission) SHALL end the run failed ("Something went wrong.", Try again); that Try again writes the record without uploading again while the hosting address is unchanged. The running dialog can be hidden (Hide, Esc, outside click) and editing goes on. Done shows the book URL, a changed-files summary and "Open site" (the site home, `noopener`); failed shows the cause, "s of t files went up" when retryable, and "Try again" re-runs the same frozen revisions, or "Open Settings → Hosting" for `cors` / `key` / `denied` / `bucket`. A tab close during a run asks first.

#### Scenario: Republish sends only the change

- **WHEN** a published book has one spread changed and is published again
- **THEN** only keys whose hash changed are PUT, and no key outside the old manifest is deleted

#### Scenario: Try again after a failed upload

- **WHEN** one asset PUT answers 503 three times
- **THEN** the dialog shows "s of t files went up", and Try again PUTs only the keys not yet on R2

#### Scenario: Online only after an upload

- **WHEN** a book saved only to a folder is published and the library is reloaded
- **THEN** before the publish the card says the book goes to the hosting address, and after it, also after the reload, that the book is there

#### Scenario: Record refused after the upload

- **WHEN** the upload ends but `library.json` refuses the write, the user presses Try again once it accepts writes, then publishes a second book
- **THEN** the first run ends failed with Try again, Try again runs no upload and ends Done with the first book online, and the second book's site still carries the first book

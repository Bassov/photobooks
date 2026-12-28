# publish Specification

## Purpose

Publishes the exported static site to the user's own Cloudflare R2 bucket from the browser: SigV4 request signing on WebCrypto, hosting credentials kept only in the editor, and an ordered incremental upload plan. The Settings form is `publish-credentials`; the Publish button and upload loop are `in-app-publish`.

## Requirements

### Requirement: R2 request signing

The system SHALL sign R2 S3 requests (PUT / HEAD / DELETE to `https://<accountId>.r2.cloudflarestorage.com/<bucket>/<key>`, region `auto`, service `s3`) with AWS Signature Version 4 on WebCrypto, matching the official AWS SigV4 test vectors.

#### Scenario: Signed upload

- **WHEN** a PUT is built for a key and body
- **THEN** it carries `x-amz-date`, `x-amz-content-sha256` (SHA-256 of the body) and an `Authorization` header whose signature matches SigV4 for those inputs

### Requirement: Hosting credentials stay in the editor

The system SHALL validate R2 credentials (account id, bucket, access key id, secret, https public base URL, no whitespace) and SHALL store them only in the editor-origin IndexedDB database `photobooks-secrets` — never in the library folder, book files, localStorage, URLs or exported site files. Error text SHALL name fields, not values; `redact` SHALL hide the key id and secret (raw, URL-encoded, base64).

#### Scenario: Export never carries the token

- **WHEN** credentials are stored and the site is exported
- **THEN** no exported file contains the access key id or secret in raw, base64 or URL-encoded form

#### Scenario: Viewer never imports credentials

- **WHEN** the import graph of `src/site/**` and the site viewer entry is walked
- **THEN** it never reaches `src/publish/credentials`

### Requirement: Ordered incremental upload plan

The system SHALL plan an upload from the exported files and the last remote manifest (`key → sha256`): put exactly the new or changed keys — assets first, then JSON, then HTML — then delete keys that are only remote and not in the run's keep set. A published book other than the open one whose page the build cannot fill (a shown photo without a hash or derivative) and whose page is already remote MUST be carried: its local page files are not put, and its remote page files plus every remote key outside `books/` are kept. The done line names the open book after "N removed".

#### Scenario: Pages after their assets

- **WHEN** a plan includes HTML pages
- **THEN** every asset or JSON put precedes every HTML put, and deletes come last

#### Scenario: Another book's unreadable photos stay online

- **WHEN** books A and B are published, then B is published again while A's photos cannot be read
- **THEN** no key of A is deleted, A's page is not overwritten, and the done line reads "N removed from “B”"

### Requirement: Hosting form validation

The hosting form SHALL trim its five fields, accept the R2 S3 endpoint URL as the account id (filling an empty bucket) and reject `http:`, `r2.dev`, site addresses with a path and EU / FedRAMP endpoints, with the Designer Spec messages that never echo a value.

#### Scenario: Endpoint URL pasted as account id

- **WHEN** `https://<32 hex>.r2.cloudflarestorage.com/my-books` is entered as the account id with an empty bucket
- **THEN** the account id becomes the lowercase 32 hex and the bucket becomes `my-books`

### Requirement: Connect checks a real write before saving

Connect SHALL PUT, HEAD and DELETE `_photobooks/check-<8 hex>.txt` within 15 s and store the credentials only when all three succeed; failures map to offline, CORS, bad key, access denied, missing bucket, timeout or other, through `redact`. The UI SHALL read only a summary (account, bucket, last 4 of the key id, site address, last check status); Forget SHALL clear every stored value.

#### Scenario: Failed check stores nothing

- **WHEN** Connect gets 403 `InvalidAccessKeyId` from R2
- **THEN** it reports "Cloudflare doesn't recognise this key" on the key and secret fields, nothing is stored, and no message, status or summary contains the secret

### Requirement: Settings → Hosting form and connected card

Settings → Hosting SHALL open, when not connected, the guided setup card (three steps: connect the Cloudflare account with a setup token, choose the site address, set up; only the current step expanded, done steps collapsed to a summary with Change) with a link to the five-field manual form (live validation, Connect only when valid), then a summary card with Check again, Replace token… and Forget token…. Step 3 shows the six provisioning rows running / done / failed; Try again resumes at the failed row and Cancel setup returns to step 2. A setup-made card says "Set up automatically" until the first Check again, "New address" for 15 minutes, and asks to delete a left setup token. Opening Settings MUST send nothing. The secret and the setup token MUST NOT enter React state, the DOM after use, logs, the URL or localStorage.

#### Scenario: Check failure in the footer

- **WHEN** Connect fails (e.g. CORS)
- **THEN** the footer shows the redacted message, the named fields ring red, a CORS failure marks help step 3, and nothing is stored

#### Scenario: Connect saves and hides the secret

- **WHEN** valid values are entered and R2 accepts the check write
- **THEN** the connected card shows, survives a reload, and the secret appears nowhere in the document, localStorage or URL

#### Scenario: Guided setup resumes at the failed row

- **WHEN** row 3 fails on a DNS conflict and the user presses Try again
- **THEN** rows 1–2 stay done and send no request, setup goes on from row 3 and ends on the connected card

#### Scenario: Forget empties the form

- **WHEN** the user confirms Forget token
- **THEN** the stored credentials and status are deleted; a setup-made record shows the setup card with focus on the setup token, a manual one the empty form with focus on Account ID

### Requirement: Publish uploads the site from a worker

A publish worker SHALL build and hash the site, read the R2 credentials from IndexedDB itself and upload against the remote manifest `_photobooks/publish-manifest.json`: puts 4 at a time with assets, then JSON, then HTML finished group by group, then deletes of old-manifest keys only, then the manifest. Transient failures (network while online, 408, 429, 5xx, 30 s timeout) MUST be retried up to 3 attempts after 1 s and 3 s; 403 / 404 / offline MUST NOT. A failed run MUST write the manifest of what is on R2. Content-hashed keys get `public, max-age=31536000, immutable`, other files `no-cache`, the manifest `no-store`. Credentials MUST NOT cross `postMessage`; a `key` / `denied` / `bucket` failure or a success updates the hosting status.

#### Scenario: Retry after a failed run sends only the rest

- **WHEN** one asset PUT fails with 503 three times and publish runs again
- **THEN** the second run puts only the keys the first did not, and deletes no key outside the old manifest

#### Scenario: Bad key marks hosting unreachable

- **WHEN** a publish gets 403 `InvalidAccessKeyId`
- **THEN** it fails with code `key` without retrying, the hosting status turns failed, and no posted message contains the key id or secret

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

### Requirement: Guided setup discovery

The system SHALL reach Cloudflare only through the same-origin `/api/cf/*` client (15 s timeout, coded errors, redacted messages) with one in-memory setup token (Workers R2 Storage · Edit, Zone · Read, API Tokens · Edit), and SHALL discover the accounts, active and pending zones, whether R2 is on and the buckets. The setup token MUST NOT reach IndexedDB, localStorage, the URL or logs.

#### Scenario: R2 is off

- **WHEN** listing buckets answers code 10042
- **THEN** discovery reports R2 off instead of failing

### Requirement: Resumable guided provisioning

Setup SHALL run six idempotent rows (bucket `pb-<host>`, CORS, custom domain, a bucket-item key as S3 keys, a check write with CORS retried every 5 s for 30 s, deleting the setup token), resumable from any row, and SHALL store the record only after the check passes, with `origin: 'setup'`, `provisionedAtMs` and `setupTokenLeft`. A record without `origin` reads as manual.

#### Scenario: Try again resumes at the failed row

- **WHEN** row 3 failed and setup runs again from row 3
- **THEN** rows 1–2 send no request and an "already attached" domain counts as done

#### Scenario: Token delete failure is not fatal

- **WHEN** deleting the setup token fails
- **THEN** the record is stored with `setupTokenLeft` and setup completes

### Requirement: Finish runs keep each end until the sheet shows it

The editor SHALL keep one Finish-runs store over the Print, Export site and Publish job stores: each run (`pdf`, `publish`, `site`) is `rest`, `run` (percent and the store's counters; Publish also its phase, done and total), `done` or `fail`, moved only on the stores' changes. An end MUST stay after the old store expires it; a state standing in an old store before the Finish-runs store existed reads as `rest`. With the sheet closed an end is `unseen` and raises one hidden-end event; opening the sheet clears `unseen`; closing it sends every end to `rest`. Publish waits while the website is saved and the website while the book is published; a PDF runs beside either. The PDF options (`single` / `2up` / `4up`, bleed, open) SHALL be kept per book in `localStorage` key `photobooks.finish.pdf.v1` (default single, bleed on, closed; broken or blocked storage reads as the default); writing them is not an undo step and does not make the book unsaved, and a write MUST keep every other book's entry, books of another library included.

#### Scenario: A hidden end outlives the pill

- **WHEN** a publish ends with the sheet closed and 60 s pass
- **THEN** the publish run is still `done` and `unseen`, and one hidden-end event was raised

#### Scenario: An end seen in the sheet is gone after closing

- **WHEN** a PDF ends with the sheet open and the sheet closes
- **THEN** the PDF run is `rest` and no hidden-end event was raised

#### Scenario: PDF options of another library's book survive

- **WHEN** book `x` of library A keeps `4up` and, with library B open, book `y` writes `single`
- **THEN** book `x` still reads `4up`

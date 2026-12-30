# preview-hosting Specification

## Purpose

Provides HTTPS hosting for the Photobooks static SPA in production and on the `preview` alias of `main` so reviewers can exercise secure-context browser APIs against a public URL.

## Requirements

### Requirement: Release by the orchestrator

Cloudflare SHALL build each commit of `main` once and upload it under the alias `preview`; a pull request SHALL NOT be built. Once a day, at the first check after 04:00, the orchestrator's repository SHALL make the newest `main` commit whose `checks` and `integration` are green the site, and SHALL bring the previous version back if the site does not open. The product SHALL hold no key and no workflow for it. The description lives in `README.md` "Hosting".

#### Scenario: Preview shows the newest main

- **WHEN** a commit lands on `main`
- **THEN** it is built once and uploaded under the alias `preview`, and the alias serves the SPA from that build

#### Scenario: A pull request is not built

- **WHEN** a pull request is opened or updated
- **THEN** nothing is built or uploaded for it

### Requirement: SPA client-route serving

Production and preview hosts SHALL serve the SPA so that client-side navigation and full-page refresh on non-root paths do not return a missing-asset failure in place of the application shell. A missing hashed build file under `/assets/` SHALL answer 404, never the application shell.

#### Scenario: Refresh on a client route

- **WHEN** a user loads or refreshes a non-root path that the SPA owns on production or a preview host
- **THEN** the response delivers the application shell suitable for client-side routing instead of a bare missing-asset error

#### Scenario: Missing hashed asset

- **WHEN** a script, worker or stylesheet request asks for an `/assets/` file that the deploy does not contain
- **THEN** the response is 404 and not the application shell

### Requirement: Stale chunk recovery after a redeploy

When a lazily loaded part of the editor fails to load (a stale chunk after a redeploy), the editor SHALL stay rendered; the app SHALL save pending edits and reload the page at most once per 60 s, and otherwise (no library to save into, failed save, or a reload just happened) show the error with a Reload action.

#### Scenario: Stale Site preview chunk

- **WHEN** the user presses Preview and its chunk cannot be loaded
- **THEN** the editor stays rendered and the page either reloads once after saving, or shows the error with Reload and Back, without a reload loop

### Requirement: Cross-origin isolation headers

Production and preview hosts SHALL send `Cross-Origin-Opener-Policy: same-origin` and `Cross-Origin-Embedder-Policy: credentialless` on SPA responses so the document can become cross-origin isolated while allowing credentialless cross-origin subresources (for example fonts).

#### Scenario: Isolated document on preview

- **WHEN** a user loads the SPA shell from a production or preview HTTPS URL
- **THEN** the document has `crossOriginIsolated === true`

#### Scenario: Local preview matches isolation headers

- **WHEN** the Vite preview server used by automated tests serves the SPA shell
- **THEN** responses include the same COOP and COEP values and the document has `crossOriginIsolated === true`

### Requirement: Release build pins Node via nvmrc

The release build SHALL pin the Node major via `.nvmrc` (or `.node-version` / `NODE_VERSION`). It MUST NOT rely on asdf or a committed `.tool-versions` pin for Node. A transient upload 504 is treated as infrastructure flake (retry), not an application defect.

#### Scenario: nvmrc is the release build pin

- **WHEN** an agent or operator configures Node for the release build
- **THEN** the pin is expressed with `.nvmrc` (major 22 is enough) and not via asdf / `.tool-versions`

### Requirement: Content Security Policy limits outbound connections

Production and preview hosts SHALL send a `Content-Security-Policy` with `connect-src 'self' https://*.r2.cloudflarestorage.com`, `script-src 'self'`, `object-src 'none'`, `base-uri 'self'` and `frame-ancestors 'none'`, so a page script can talk only to its own origin and R2.

#### Scenario: Other origins are blocked

- **WHEN** the app is served with the `public/_headers` policy and a script fetches another origin
- **THEN** the fetch fails with a CSP violation, an R2 endpoint fetch is allowed, and loading the app raises no violation

### Requirement: The editor's opening is fetched ahead

Once Start knows the library folder and the page is idle, the app SHALL fetch into the HTTP cache, without starting them, the files the choice of a photo folder needs before the editor shows (the folder walk, photo, JPEG head and derived-cache worker files and the cover's italic font). Production and preview hosts SHALL serve the hashed build files under `/assets/` with `Cache-Control: public, max-age=31536000, immutable`, and the Vite preview server used by automated tests SHALL send the same value.

#### Scenario: Slow network after Start is idle

- **WHEN** the library is chosen, the page has gone idle, every request then takes one second, and the user chooses a photo folder
- **THEN** the editor with its tray is usable within the choice's 500 ms budget and none of those files is asked for over the network

# polka-name

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item polka-name
Status: done

## Scope

P01 (phase P, wave 0; Owner Q-44, 2026-12-13): the name Polka in the present interface. Source of truth: rd-prod-plan spec §6 «P01, the name: exact values».

- [x] Words: every user-visible `Photobooks` in `src/` becomes `Polka` (Hosting, Hosting setup, Interface, Library mark, Library, Settings, Site settings, stale chunk, unsupported browser, Welcome, export / print errors, filmstrip drop status). Present type and colours stay (drawn word: P04).
- [x] Tab: `index.html` title `Polka`; with a book open `<book title>, Polka` (no «·»); `site.html` fallback title `Polka`.
- [x] Icon: `favicon.ico`, `favicon.svg`, `apple-touch-icon.png`, `icon-192.png`, `icon-512.png`, `site.webmanifest` copied from `uikit/public/` into `public/`, with the kit's `<link>` lines in `index.html`. Exported site icon: P49.
- [x] Site defaults: fallback title `Polka`; fallback lead `Books by <author>.`; Site title placeholder `Polka`.
- [x] Cloudflare: the setup token is named `Polka setup` and the sentence asking to delete it names the same.
- [x] Unit tests and product e2e that name `Photobooks` updated.
- **Stays `photobooks`:** storage keys, IndexedDB / OPFS names, drag and clipboard types, picker ids, `_photobooks/` of a published site, code identifiers, the repo, the Worker address, `https://photobooks.app` on the unsupported screen.
- **Hard nos:** no old-interface redesign, no new features (frozen from P03); off limits: `uikit/**`, `src/project/**`, `src/editor/{libraryFieldStore,siteSettingsStore,bookStore,EditorFrame}.ts(x)`, `src/editor/export/exportSiteRun.ts`, `src/assets/derivedCache/**`, `src/ui/Icon.test.tsx`.
- **Done when:** `git grep -n Photobooks -- src/ index.html site.html` finds no user-visible string (leftovers listed with a reason in the PR); one e2e assertion pins the tab title `Polka` on the start screen and `<title>, Polka` with a book open; `public/` has the six icon files, `index.html` links them and a check pins the favicon link; changed unit tests and e2e specs pass.
- **Perf:** N/A (static strings; the tab title follows the book store with no extra render).
- **Browser check:** on the preview the tab reads `Polka` with the Polka icon, Welcome says "Welcome to Polka", opening a book makes the tab `<title>, Polka`, Settings → Site shows the `Polka` placeholder.
- **UI kit:** `uikit/index.html` (favicon `<link>` lines), `uikit/public/site.webmanifest` and icon files; partial: the drawn Polka word waits for P04.

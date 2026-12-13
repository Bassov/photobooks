# Polka UI kit

The kit is the design's source of truth: every screen of the redesign, live, with its features, scenarios
and the components it is built from. The design language it carries is written down in
`docs/design.md` (tokens, type, components, screens). The product (`src/`) still follows the old design
until phase P rebuilds it (`docs/design-old.md`); the old kit is kept as a frozen archive.

Built with React 19, `react-aria-components` and plain CSS on the kit's tokens. One theme (light), one
interface size.

## Addresses

| What | Address | In the repo |
| --- | --- | --- |
| The kit (index) | `/uikit/` = `dist/uikit/index.html`; from disk `uikit/dist/index.html` | `src/`, `public/`, `index.html` |
| Its demo | `/uikit/#/demo` (`?scenario=` picks one) | `src/demo/` |
| A screen | `/uikit/#/screen/<id>`, full window `/uikit/#/full/<id>` | `src/pages/` |
| A feature | `/uikit/#/feature/<slug>` (`#/f/<slug>` too) | `src/pages/` |
| Components | `/uikit/#/components`, one card `/uikit/#/components/<section>` | `src/components-page/` |
| Credits | `/uikit/#/credits` | `src/kit/CreditsPage.tsx` |
| The Archive page | `/uikit/#/archive` | `src/kit/ArchivePage.tsx` |
| The frozen old kit | `/uikit/archive/` = `/uikit/archive/index.html#/` | `public/archive/` |
| The old new-kit address | `/next/…` under the kit forwards to `/uikit/…`, same query and hash | `public/next/index.html` |

Roadmap items, PRs and issues cite a page as `UI ref: uikit#/screen/<id>`, `uikit#/feature/<slug>`,
`uikit#/full/<id>` or `uikit#/components/<section>`. A page of the old kit is cited as
`uikit/archive/#/…`.

## Run

From the repository root:

```bash
pnpm uikit:dev          # vite on http://127.0.0.1:5173
pnpm uikit:build        # → uikit/dist/ (one classic bundle, base "./", hash routing; opens from disk)
pnpm uikit:typecheck    # tsc -b
```

`pnpm uikit:build:deploy` builds into `dist/uikit/` for the preview host. `scripts/build.mjs` runs the
build; `scripts/file-protocol.ts` makes the bundle a classic deferred script, so `dist/index.html` opens
over `file://`. The kit's unit tests run in the root Vitest (`pnpm exec vitest run uikit/src`); its e2e
specs are `e2e/kit-*.spec.ts`.

## Folders

`src/` has one folder per stage of the redesign, in program order, plus the shared parts:

| Folder | Holds |
| --- | --- |
| `start/`, `frame/`, `book/`, `design/`, `masters/`, `cover/`, `finish/`, `settings/`, `shelf/` | a stage's screen parts, demos and scenarios |
| `pages/` | the registry: one manifest per stage (`rd-<stage>.ts`, `kit-sample.ts`), joined by `index.ts` |
| `ui/` | the components, one folder each (`<Name>/<Name>.tsx` + `<Name>.css`, see `ui/README.md`) |
| `components-page/` | the Components page: one card per file in `sections/` |
| `styles/` | `tokens.css` (the only token file) and `type.css` (the type steps) |
| `kit/` | the kit's shell: router, bar, index, screen, feature, full, credits and Archive pages |
| `demo/` | `#/demo`, the walk through the whole product |
| `sample/` | the sample book's data (`thailand.data.ts`, written by `scripts/demo-book-data.mjs`) |
| `core/` | small shared helpers |

## Adding a page and a scenario

1. A screen is an object `{ id, title, stage, shot, built, features, … }` in its stage's manifest
   `src/pages/rd-<stage>.ts` (types in `src/pages/types.ts`). `src/pages/index.ts` joins the manifests in
   program order; a stage edits only its own manifest.
2. A feature is an entry of its screen's `features`: `{ slug, name, kind, milestone, scenarios, built,
   notes, demo }`. `notes` holds What, Where, Why, Keys and Edges; `demo` is the live component.
3. A scenario is one file `src/<stage>/scenarios/<slug>/<nn>-<name>.ts(x)`, ordered by its number. The
   stage's scenario module collects the files with `import.meta.glob`; the manifest reads them with
   `scenariosOf(slug)`. Adding a scenario edits no shared list.
4. A component card is one file `src/components-page/sections/<nnn>-<name>.tsx` exporting `card` (its
   `id` is the `#/components/<section>` anchor) and its body as the default export.
5. A new token, component or screen is named in `docs/design.md` in the same change;
   `scripts/design-doc.test.mjs` fails until it is.

## The archive

`public/archive/` is the old kit's last build, byte for byte, with its photo credits
(`public/archive/PHOTO-CREDITS.md`). It is never edited: `scripts/kit-archive.files.mjs` at the
repository root lists every file with its size and sha256, and `scripts/kit-archive.test.mjs` fails on
any change. The old kit's source is in git at `ded35a460efe2d68322cbbcc6185c95028e1e026`. The Archive
page (`#/archive`) opens its pages, each in a new tab.

## Fonts and licences

- `public/fonts/`: Schibsted Grotesk, Newsreader and Geist Mono (the kit's three faces), and Inter, Lora,
  Fraunces and the sample Lato for the books' Title font list; all SIL OFL 1.1. Files, sizes, sources
  and licence texts: `public/fonts/LICENCES.md` and the `OFL-*.txt` beside it.
- `public/licences/`: the licences of React and `react-aria-components` (MIT / Apache-2.0).
- Photographs: the sample book's pictures come from their host (`src/sample/`); each demo names the
  photographs it shows in the line under it, and `#/credits` lists them with their licences.

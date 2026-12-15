## Decisions

1. `main.ts` reads `#site-data` as `site.html` does (JSON, no markup); no data = the sample guard: `?books=<n>` →
   `sampleShelf(n)`, else `sampleSiteInput` (lazy). A book page (until P48b) shows the shelf of its entry.
2. `mountSite.ts` is the twin of the kit's `SiteMount.tsx` (`mountReading`, `mountShelf`, `shelfDataOf`,
   `credits: false`). Each slot file exports one function of a fixed `SlotContext`; the stand-ins return nothing, so
   the shelf has no `onOpen` and writes no address. Later items replace a slot file only.
3. `site.css`: the roadmap's root rule; `--ps-face-sans` / `--ps-face-serif` = Inter / Lora Variable (D9), chrome
   faces the kit's (Schibsted woff2 bundled by URL; `kit.css` stays tokens only). Nothing reads a setting (D8).
4. `sampleShelf` keeps its own table of the kit's `sets.first(100)` (the kit's sets are not behind the door).
5. Design language: N/A, the page uses the kit's own tokens through `kit.css`, not `docs/design.md`.

## Touch-set & Test Plan

| File                                  | Why                     |
| ------------------------------------- | ----------------------- |
| `shelf.html`                          | the entry               |
| `src/shelf/main.ts`                   | reads the data          |
| `src/shelf/mountSite.ts`              | twin of `SiteMount.tsx` |
| `src/shelf/site.css`                  | root rule, faces        |
| `src/shelf/slots/reader.ts`           | stand-in                |
| `src/shelf/slots/address.ts`          | stand-in                |
| `src/shelf/slots/head.ts`             | stand-in                |
| `src/shelf/model/sampleShelf.ts`      | `?books=<n>`            |
| `vite.config.ts`                      | entry `shelf`           |
| `e2e/polka-site-shelf.spec.ts`        | M1–M4                   |
| `src/shelf/mountSite.test.ts`         | unit                    |
| `src/shelf/model/sampleShelf.test.ts` | unit                    |

- Unit: `sampleShelf` sets; `mountSite` options and slots. e2e: M1–M4, `?books=0`, the sample, → moves the hand.

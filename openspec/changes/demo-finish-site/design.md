## Decisions

1. Inside `#/demo` (a walk present) the PDF runs 8 s (`DEMO_PDF_MS`), so it ends within the 10 s a live demo waits; outside the demo rd-finish's 12 s stands.
2. A card's run that goes from `run` to `done` says one note through the walk: PDF `saved`, Publish `published`, website `written` (`useEndNote` in `FinishDemo`). A card that starts done (a scenario) says nothing.
3. `toSite` clears a standing note, so the site's standing line (`site`, `Back to Polka`) shows at once after Publish's note.

## Touch-set & Test Plan

| File                                        | Why                        |
| ------------------------------------------- | -------------------------- |
| `uikit/next/src/finish/demo/FinishDemo.tsx` | demo PDF clock, end notes  |
| `uikit/next/src/finish/demo/run.ts`         | `DEMO_PDF_MS`              |
| `uikit/next/src/demo/say.ts`                | three notes, `RUN_ENDS`    |
| `uikit/next/src/demo/joins.ts`              | `toSite` clears the line   |
| `uikit/next/src/demo/say.test.ts`           | Studio twelve + run ends   |
| `uikit/next/src/demo/joins.test.ts`         | `toSite` line null         |
| `e2e/kit-next-demo-fix-finish-site.spec.ts` | Done-when 1–5              |
| `docs/roadmap/P5/demo-finish-site.md`       | item filled from the brief |

- `docs/roadmap.md`'s line is the preflight's item add (commit `8d9a90c7`), not this change.
- Reuse: `useRunClock`, walk `say`, `pixelsAt` (paint probe).
- Tests: unit (say, joins); e2e the new spec (runs on the page clock; table test by mouse at each control's centre).

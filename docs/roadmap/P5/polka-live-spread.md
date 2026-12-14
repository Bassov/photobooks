# polka-live-spread

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item polka-live-spread
Status: done

P27a (spec rd-prod-w3 §5, lane `design-core`, `[prep]`, proposal): the live tag `{spread}` prints the pages of the spread the text is drawn on.

## Scope

- [ ] `src/core/text/resolveText.ts`: `{spread}` prints the spread's pages in the pager's words without `Pages` (`pageLabel(index, spreadCount)`: `1`, `2–3` … en dash, a single last page `8`), not the 1-based spread index.
- [ ] Screen (`resolveSpread`), PDF (`paintPdf` via `resolveSpread`) and site (`buildSiteTree` `siteBook`) go through that one resolver; the PR lists each caller as covered or left out with a reason.
- [ ] Openspec change: proposal + tasks + `layout-geometry` delta of the Live captions requirement.
- **Hard nos:** no UI; `src/editor/liveCaption.ts` `LIVE_TOKENS` is not edited (no `{spread}` chip); off limits: `src/polka/**`, `uikit/**`, `src/core/schema.ts`, `src/core/ops/applyBookOp.ts`, `src/editor/session/**`, `src/editor/project/**`, `knip.json`, `.dependency-cruiser.cjs`.
- **Browser check:** N/A (core only, no UI; the tag has no chip).

## Done when

- L1: `{spread}` on the first, a middle, the last spread and the single spread of a one-spread book prints the pager's label; unit tests in `src/core/text/resolveText.test.ts`.
- L2: one test per path (screen, PDF, site) shows the resolver's text.
- L3: text without `{spread}` resolves as on main; existing text/pdf/site tests unedited and green.
- `pnpm typecheck`, `pnpm deps`, `pnpm knip` green; `stryker:diff` on the changed core file.

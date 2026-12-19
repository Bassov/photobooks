# design-r131-kit-template-dedupe

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item design-r131-kit-template-dedupe
Status: done

## Scope

- [x] **M350** (Designer parity rd-prod-w2 p6, Round 131): the new kit's Layouts sheet `Save as template` pressed again on the same arrangement adds nothing, as prod (rd-prod-w2 P16b, `user-templates` UT2): the count stays, My templates shows, the existing tile flashes (lifted `translateY(-2px)` with `0 0 0 1px var(--edge-hover), var(--shadow-contact)` from 15 % to 85 % of 1200 ms; reduced motion: the edge only) and the status line reads `Already in My templates as “<name>”`. Same arrangement = prod's `findSameSavedTemplate` rule (every frame box in order within half a percent of the page). A different arrangement still adds `Template N`. Kit only (`uikit/src/book/**`), e2e in `e2e/kit-next-book-custom.spec.ts`.
- **Browser check:** `/uikit/#/full/layouts-shuffle?scenario=Layouts sheet, custom`: Save as template, Enter, Save as template again → My templates 3, Template 3 flashes, status line `Already in My templates as “Template 3”`.

## Done note

Kit `useSheet.save` dedupes by `sameTemplate` (prod `findSameSavedTemplate` rule); `LayoutsSheet` flashes the tile via WAAPI as prod `flashTile`; BookDemo shows `Already in My templates as “…”` on the status line. e2e `kit-next-book-custom.spec.ts` "Save as template again on the same arrangement".

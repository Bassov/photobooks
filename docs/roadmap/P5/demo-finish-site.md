# demo-finish-site

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item demo-finish-site
Status: done

## Scope

- [ ] In the new kit's `#/demo`, Finish works end to end as a simulation (Owner 2026-12-10): Save PDF and Publish run and end as if done (progress, result, a note on the strip); nothing is written or uploaded; every other control of the sheet does something visible or is disabled.
- [ ] The personal site is reachable from Finish's `Open site` and the strip select's "Published site"; there the shelf, opening a book in the reader, turning pages and the way back work.
- **Done when:** `e2e/kit-next-demo-fix-finish-site.spec.ts` (< 250 lines, 1440×900, Chromium): Save PDF done within 10 s with a strip note; Publish → `Open site` with a strip note; the shelf's covers painted, a book read and turned, `Back to Polka` back to where you came from; the select's "Published site" the same; a table test presses every control of the sheet and the site once (a visible change, or disabled).
- **Browser check:** `#/demo?scenario=Finish`: Save PDF, Publish, `Open site`, `Open`, → , `Shelf`, `Back to Polka`.

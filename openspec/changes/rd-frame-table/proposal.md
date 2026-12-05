## Proposal

Roadmap: `docs/roadmap/P5/rd-frame-table.md` (scope / Done when / Browser). UI ref: `uikit#/feature/editor-chrome-toolbar`.

### Scope out

- What stands on the table (flatplan, spread, rulers, guides: `rd-book`, `rd-design`); the stand-in stays the content.
- Top bar states, tray, photo bar, Preview (R2, R5, R8, R9); `state.ts`, `TopBar`, `sampleBook.ts`, `pages/rd-frame.ts` untouched.
- Interface size (D8); the product (`src/**`) and the old kit (`uikit/src/**`).

### Delta / Risk

- e2e observables: happy (A03 fit 86 %, Ctrl + wheel / keys / menu), interact (Space or H drag pans when zoomed; none at fit), empty (whole book: no zoom item, status line absent until a gesture). No page-level scroll; the table clips (`overflow: hidden`).
- `StatusLine` loses `action` (one consumer: the rd-foundation card); its e2e pins move with it.

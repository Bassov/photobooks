## Decisions

1. Strip and pile go into `site/shelf.ts` beside the row, as in the demo's `app.js` (shared `layout`, `select`, hits). `decideMode` reads the root's box, never the window; pointer places use `local()` (the box may be scaled). The strip's book in hand is a second `Book3D`, made on first use.
2. Box rule: no `history.replaceState`, no `sessionStorage`; the strip hint is seen once per mount, so a scenario starts as the demo's first visit (`demo-390`: hint shown).
3. `hold: "noscript"` builds the markup only (no books, no listeners) plus the demo's no-script line `.ps-nojs`.
4. `scenarios/boxed.tsx` draws `Site` at the box's size, centred, scaled down only when the frame is smaller (768 × 1024 in the 1440 × 900 card); 1 in full view.
5. measure.json has no 844 × 390 or 768 × 1024 run: SH12 / SH13 rects come from the Studio demo measured with `measure.mjs`'s probe (touch, like its phone run; its 390 run equals `demo-390`).

## Touch-set & Test Plan

| Path                                                               | Why                        |
| ------------------------------------------------------------------ | -------------------------- |
| `uikit/next/src/shelf/site/shelf.ts`                               | strip, pile, noscript      |
| `uikit/next/src/shelf/site/shelf.css`                              | rack, `.is-strip`, queries |
| `uikit/next/src/shelf/Site/SiteMount.tsx`                          | `hold` type                |
| `uikit/next/src/shelf/scenarios/boxed.tsx`                         | scaled box                 |
| `uikit/next/src/shelf/scenarios/personal-site/10-phone-eight.tsx`  | SH10                       |
| `uikit/next/src/shelf/scenarios/personal-site/12-phone-side.tsx`   | SH12                       |
| `uikit/next/src/shelf/scenarios/personal-site/13-tablet-eight.tsx` | SH13                       |
| `uikit/next/src/shelf/scenarios/personal-site/19-noscript.tsx`     | SH19                       |
| `e2e/kit-next-shelf-phone.spec.ts`                                 | checks                     |

- Reuse: Book3D poses, `setCamera`, H2's e2e helpers pattern, `pixelsAt`.
- e2e: happy SH10 / SH12 / SH13 (rects ±0.5, paint), interact (thumb run changes the label), empty SH19. Skill `ui-review` before push.

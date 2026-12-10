## Decisions

1. **Loop:** `useSheet` built `contactSheet(...)` in render, a new `Layout` each render; BookDemo's `book` memo and its `keepBook` effect (store write, re-render) ran every render (React #185). Now `useMemo` on cols / rows / margin / gap.
2. **Steppers while Arrange holds the layout:** cols / rows come from the held layout (`gridOf("contact-CxR")`), so Undo moves the steppers back; a stepper move calls `held.keep(contactSheet(...))`, one Undo step each.
3. **Text frames:** pure `clearOf(layout, texts)` in `layouts.ts` cuts each frame overlapping a text box to its biggest part below / above / right / left of it, 5 mm away; same object when nothing changes (memo-safe) and for `Contact sheet` (equal grid, LS05). `clearOfText(layout, made)` in `paper.ts` reads the text layers. Applied in BookDemo `shown`, `bookOps.shuffled`, SheetDemo `over`, Design's `relaid`.

## Touch-set & Test Plan

| File                                       | Why                 |
| ------------------------------------------ | ------------------- |
| `uikit/next/src/book/demo/layouts.ts`      | `gridOf`, `clearOf` |
| `uikit/next/src/book/demo/paper.ts`        | `clearOfText`       |
| `uikit/next/src/book/demo/useSheet.ts`     | memo, held grid     |
| `uikit/next/src/book/demo/BookDemo.tsx`    | clear `shown`       |
| `uikit/next/src/book/demo/bookOps.ts`      | clear Shuffle       |
| `uikit/next/src/book/demo/SheetDemo.tsx`   | clear `over`        |
| `uikit/next/src/design/demo/layouts.ts`    | clear `relaid`      |
| `uikit/next/src/book/demo/layouts.test.ts` | unit                |
| `e2e/kit-next-demo-fix-layouts.spec.ts`    | e2e                 |

- Tests: unit (cut below title, identity kept, biggest part, inside-text, bar layouts clear of pages 7–8 texts, `gridOf`); e2e happy + interact (steppers, Undo) + paint; empty N/A. No tokens / primitives change; skill `ui-review` before push.

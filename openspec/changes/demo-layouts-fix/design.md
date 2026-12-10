## Decisions

1. **Loop:** `useSheet` built `contactSheet(...)` in the render body, a new `Layout` each render; BookDemo's `book` memo and its `keepBook` effect (session store write → re-render) then ran every render (React #185). The contact layout is now `useMemo` on cols / rows / margin / gap.
2. **Steppers with Arrange holding the layout:** the grid shown is the held layout's (`gridOf(id)` reads `contact-CxR`), so Undo brings the steppers back with it; a stepper moved while Contact sheet is kept calls `held.keep(contactSheet(...))`, one step of Undo each (`choose` ignores a same-id layout, so Margin / Gap stay live, not steps).
3. **Text frames:** `clearOf(layout, texts)` in `layouts.ts` is pure: each frame overlapping a text box becomes its biggest part below / above / right / left of it, a 5 mm gutter away (below first on a tie); same object back when nothing changes (memo-safe); ids and counts kept. `clearOfText(layout, made)` in `paper.ts` reads `made`'s text layers. Applied where a layout meets a spread: BookDemo `shown` (bar, Shuffle preview, sheet), `bookOps.shuffled` (whole book), SheetDemo `over`, Design's `relaid`. Not in thumbnails.

## Touch-set & Test Plan

| File                                       | Why                       |
| ------------------------------------------ | ------------------------- |
| `uikit/next/src/book/demo/layouts.ts`      | `gridOf`, `clearOf`       |
| `uikit/next/src/book/demo/paper.ts`        | `clearOfText`             |
| `uikit/next/src/book/demo/useSheet.ts`     | memo + held grid steppers |
| `uikit/next/src/book/demo/BookDemo.tsx`    | clear `shown`             |
| `uikit/next/src/book/demo/bookOps.ts`      | clear Shuffle             |
| `uikit/next/src/book/demo/SheetDemo.tsx`   | clear `over`              |
| `uikit/next/src/design/demo/layouts.ts`    | clear `relaid`            |
| `uikit/next/src/book/demo/layouts.test.ts` | unit                      |
| `e2e/kit-next-demo-fix-layouts.spec.ts`    | e2e                       |

- Reuse: `contactSheet`, `relaid`, Arrange's `choose` / Undo.
- Tests: unit `layouts.test.ts` (cut below title, identity kept, biggest part, inside-text, every bar layout clear of MADE_7_8 / MADE_SAMPLE texts, `gridOf`); e2e as the roadmap's Browser check.

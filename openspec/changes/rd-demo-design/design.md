## Decisions

1. `designSpreadOf` takes the book and the spread's index (page numbers and the master's items need them), reads
   `paperOf`; pages 7–8 and 11–12 keep Design's ids, grid and guides.
2. Leaving Design writes the spread back (`madeSpreadOf`); the round trip of an untouched spread is the identity.
3. The frame's style moves from the panel into Design's state, so it is kept across the selection and goes back.
4. `DesignDemo` `book` and `editDemo` `walk` props are optional: scenarios outside the demo do not change.
5. The paper reads each spread's master and a master's page numbers from the book (`masters`, `masterList`).
6. UI reuses the kit's existing tokens and components; none new. e2e: happy walk, the interaction's paint on the
   Arrange spread, the empty case (untouched spread). `ui-review` before push.

## Touch-set & Test Plan

| Path                                              | Why               |
| ------------------------------------------------- | ----------------- |
| `uikit/next/src/demo/book.ts`                     | read / write-back |
| `uikit/next/src/demo/book.test.ts`                | units             |
| `uikit/next/src/demo/parts/BookPart.tsx`          | parts             |
| `uikit/next/src/demo/parts/DesignPart.tsx`        | new               |
| `uikit/next/src/design/demo/DesignDemo.tsx`       | `book`            |
| `uikit/next/src/design/demo/FramePanel.tsx`       | style lifted      |
| `uikit/next/src/design/demo/state.ts`             | start fields      |
| `uikit/next/src/design/demo/spreads.ts`           | grid export       |
| `uikit/next/src/masters/demo/EditDemo.tsx`        | `walk`            |
| `uikit/next/src/book/demo/book.ts`                | masters           |
| `uikit/next/src/book/demo/paper.ts`               | numbers           |
| `uikit/next/src/book/SpreadPaper/SpreadPaper.tsx` | master            |
| `e2e/kit-next-demo-design.spec.ts`                | new               |

- No gate config changes. Shared `SpreadPaper` is guarded by the unchanged `kit-next-book-*`, `kit-next-paper-*`,
  `kit-next-demo-*` specs.
- Tests: units (identity, moved, style, turn, text, new / gone frame, no master); e2e by the product's controls.

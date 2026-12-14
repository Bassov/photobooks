## Decisions

1. `PhotoExtent` `picture?: ReactNode`: given, it stands in a `div.pk-extent-photo` with the same `paleLook` place
   (opacity 0.3, turn, flip, adjust) where the `img` stood; absent, the `img` exactly as today. `PhotoInFrame`
   passes its `picture` through to the extent (it draws no image of its own).
2. Types: `Frame` from `book/types`, `Crop` / `straightenScale` from `SpreadPaper/Slot` (not the demo wrapper
   `SpreadPaper`), so the parts' closure leaves `book/demo`.
3. `Carried` photos `{ src, tone? }`; the ground is `groundOf(p.tone)` (no tone: `--table`). The `frame/demo`
   `toneOf` import leaves `Carried`; the shared kit hook `book/demo/useCarry.ts` adds `tone: toneOf(src)` when it
   lifts, so Book and Cover demos draw as today without editing `cover/**`.
4. `Carried` `bounds?: () => DOMRect`: the corner subtracted from window px is `bounds()`'s, else `winBox(win)` as
   today; the portal target is unchanged.
5. No door line (see proposal).

## Touch-set & Test Plan

- Files:

| Path                                                       |
| ---------------------------------------------------------- |
| `uikit/src/book/PhotoExtent/PhotoExtent.tsx`               |
| `uikit/src/book/PhotoInFrame/PhotoInFrame.tsx`             |
| `uikit/src/book/Carried/Carried.tsx`                       |
| `uikit/src/book/demo/useCarry.ts`                          |
| `uikit/src/book/CaptionField/CaptionField.tsx`             |
| `uikit/src/book/PageDrop/PageDrop.tsx`                     |
| `uikit/src/book/LayoutThumb/LayoutThumb.tsx`               |
| `uikit/src/book/PhotoExtent/PhotoExtent.test.ts`           |
| `uikit/src/book/PhotoInFrame/PhotoInFrame.picture.test.ts` |
| `uikit/src/book/Carried/Carried.test.ts`                   |
| `uikit/src/book/demo/useCarry.test.ts`                     |

- Reuse: `groundOf`, `winBox`, `book/types`, `Slot`.
- Tests: unit (RTL, `createElement`): extent with/without `picture`; `PhotoInFrame` passes `picture`; Carried
  tone → ground colour, no tone → `var(--table)`, `bounds` → position from its rect; `useCarry` lifted photos carry
  the sample tone. e2e: the kit specs on `.pk-pif*`, `.pk-extent*`, `.pk-carried*` unedited.

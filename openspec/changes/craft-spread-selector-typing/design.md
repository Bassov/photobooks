## Decisions

1. `src/render/spreadViewSelector.ts` exports `SPREAD_VIEW_TEST_ID = 'spread-view'` and `SPREAD_SELECTOR`. `SpreadView.tsx` renders the id from it; editor modules import it instead of importing the React component (keeps gesture modules React-free). Compound selectors (`Rulers`, `galleryDrop`) concatenate the constant; the matched elements are unchanged.
2. `isTypingTarget(el)` in `src/editor/isTypingTarget.ts` is the only typing predicate. True for: an `<input>` whose type is not button-like / toggle (`button checkbox color file hidden image radio range reset submit`), an element in a `textarea` or `select`, an element whose nearest `[contenteditable]` ancestor-or-self is not `"false"`. galleryDrop's "every input type" is dropped (incidental `closest('input')`).
3. Replaced: galleryDrop private `isTypingTarget`, usePasteboardCamera `isTextField`, EditorTopBar Ctrl+0 guard, field part of frameClipboard `OWN_KEYS`; cropGesture keeps "any input" on top of it (crop sliders own arrows).

## Touch-set & Test Plan

| Path                                |
| ----------------------------------- |
| `src/render/spreadViewSelector.ts`  |
| `src/render/SpreadView.tsx`         |
| `src/editor/frameGesture.ts`        |
| `src/editor/frameHandleGesture.ts`  |
| `src/editor/photoGesture.ts`        |
| `src/editor/marquee.ts`             |
| `src/editor/selectionPeer.ts`       |
| `src/editor/FrameContextMenu.tsx`   |
| `src/editor/GuidesOverlay.tsx`      |
| `src/editor/Rulers.tsx`             |
| `src/editor/TextEditOverlay.tsx`    |
| `src/editor/pasteboardReveal.ts`    |
| `src/editor/galleryDrop.ts`         |
| `src/editor/isTypingTarget.ts`      |
| `src/editor/isTypingTarget.test.ts` |
| `src/editor/frameClipboard.ts`      |
| `src/editor/EditorTopBar.tsx`       |
| `src/editor/usePasteboardCamera.ts` |
| `src/editor/cropGesture.ts`         |

- Reuse: existing caller unit tests and e2e (`drag-swap` Backspace in input, `frame-copy-paste` caption keys) unchanged.
- Unit: `isTypingTarget.test.ts` adds select, option in select, child of contenteditable, `contenteditable=""`, a false island, button, the extra input types, null.

## Decisions

1. The screen is the kit's `EditorFrame` + `TopBarView` (through `kitFrame.ts`); each slot a stand-in file the view
   picks. `docs/design.md`: kit parts and tokens only, nothing new.
2. The bar calls today's paths: `leaveEditorForLibrary`, `renameBookInLibrary` (sample trip, no library:
   op `setTitle`), `undoBook` / `redoBook`, and today's three key installers. Saving word follows
   `saveIndicatorLabel`'s rule; none without a library (the sample trip).
3. Step words: a map over `BookOp['type']` (compile-time complete, null = not a step). History keeps labels, so the
   bar maps today's static label to its word; other labels pass through. Old tooltips untouched.
4. Stores are module state + `useSyncExternalStore`; toasts reuse the kit's `ToastQueue` (an action keeps a toast
   until used or replaced). Exports later items call carry `@public` (knip); `knip.json` untouched.
5. No security surface, no worker work.

## Touch-set & Test Plan

| File                                        | Why               |
| ------------------------------------------- | ----------------- |
| `src/polka/screens/editor.tsx`              | mount             |
| `src/polka/editor/EditorScreen.tsx`         | frame             |
| `src/polka/editor/editor.css`               | root box          |
| `src/polka/editor/frame/Bar.tsx`            | bar               |
| `src/polka/editor/frame/barModel.ts`        | bar values        |
| `src/polka/editor/frame/stepWords.ts`       | words             |
| `src/polka/editor/state/view.ts`            | store             |
| `src/polka/editor/state/toasts.ts`          | store             |
| `src/polka/editor/state/carry.ts`           | store             |
| `src/polka/editor/state/replace.ts`         | store             |
| `src/polka/editor/slots/Tray.tsx`           | stand-in          |
| `src/polka/editor/slots/Plan.tsx`           | stand-in          |
| `src/polka/editor/slots/Spread.tsx`         | stand-in          |
| `src/polka/editor/slots/Sheet.tsx`          | stand-in          |
| `src/polka/editor/slots/Making.tsx`         | stand-in          |
| `src/polka/editor/slots/Shortcuts.tsx`      | stand-in          |
| `src/polka/editor/slots/Cover.tsx`          | stand-in          |
| `src/polka/editor/slots/Endpaper.tsx`       | stand-in          |
| `src/polka/editor/slots/BookSettings.tsx`   | stand-in          |
| `src/polka/editor/layouts/useLayoutsBar.ts` | stand-in          |
| `src/polka/editor/missing/reviewSlot.tsx`   | stand-in          |
| `src/polka/root.css`                        | root rules        |
| `src/polka/PolkaApp.tsx`                    | imports root.css  |
| `src/polka/NotRebuilt.tsx`                  | removed           |
| `src/polka/NotRebuilt.css`                  | removed           |
| `e2e/polka-editor-bar.spec.ts`              | E1, E3, E4        |
| `e2e/polka-ui-switch.spec.ts`               | waits for the bar |

- Unit: `stepWords.test.ts` (every step type has a word), `barModel.test.ts`, `state/*.test.ts`, `Bar.test.tsx`,
  `EditorScreen.test.tsx`.
- e2e vs `#/full/editor-chrome-toolbar?scenario=…&still=1`: E1 "Whole book", E3 "Rename" / "Long title", E4.

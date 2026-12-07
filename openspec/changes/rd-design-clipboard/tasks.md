## Implementation

- [x] 1. `clipboard.ts`: session clipboard, paste/duplicate geometry (+5 mm, inside the spread), sentences
      (e2e `FM08 Pasted…`, `Duplicate…`, `FM10…`)
- [x] 2. `useClipboard.ts` + `useHistory` step undo: keys, menu commands, copy sentence 2.5 s, Del toast with Undo
      (e2e `Copy from the menu and Ctrl C…`, `FM09…`)
- [x] 3. `DesignDemo.tsx` wiring (menu `copied`, `ToastRegion`, angles of copies), `DesignStart.did`
      (e2e `FM07 Copied…`, `Cut…`)
- [x] 4. Scenarios FM07–FM10 (`frame-context-menu/02-clipboard.ts`) (e2e FM07–FM10; `uikit:qa:quick` 63/63)
- [x] 5. `e2e/kit-next-design-clipboard.spec.ts`: every D15 check line, FM07–FM10 (8 passed; `kit-next-design-*` 136
      passed)

## Manual test scenarios

1. `#/full/frame-context-menu?scenario=Three frames`: Copy, the sentence for 2.5 s; Ctrl V, three copies 5 mm off,
   selected.
2. `?scenario=Photo frame`: Del, the toast with Undo; Undo brings the hero with its photo back.

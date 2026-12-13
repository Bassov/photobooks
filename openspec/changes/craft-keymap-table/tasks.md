## Implementation

- [x] 1. `editorKeymap.ts`: chords, named gate rules, one listener, `keymapConflicts` (`editorKeymap.test.ts`).
- [x] 2. Grid, rotate and history installers register entries (existing installer tests green).
- [x] 3. Layout cycle and arrange register one entry per direction / action; `layoutCycleKeyDir` and `arrangeShortcut` removed, their cases moved to dispatch tests.
- [x] 4. e2e `rulers.spec.ts`: "Shift+R typed into a text box never paints the rulers".

## Manual test scenarios

1. Focus the Book settings pages box and press Shift+R: no rulers. Click the canvas and press Shift+R: rulers show.

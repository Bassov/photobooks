## Decisions

1. `EditorSelection` gains a Masters context: `none`, `frames` and `book` carry an optional `masters: { parentId }`; `cover` / `endpaper` cannot, so "Masters tab + cover / endpaper" is unrepresentable.
2. `setEditorSelection` carries the Masters context onto `none` / `frames` / `book`; a cover or endpaper pick leaves Masters.
3. `setMastersContext(context | null)`: a tab switch or parent pick drops the selection (crop included), replacing the caller clears.
4. `leftPanelTabStore` exports become views; a parent picked on Pages is remembered for the next visit.
5. `MasterSection` drops the redundant `setCoverSelected(false)`.
6. UI: N/A, no visual change (state refactor only).

## Touch-set & Test Plan

| File                                         | Why                          |
| -------------------------------------------- | ---------------------------- |
| `src/editor/editorSelection.ts`              | Masters context in the union |
| `src/editor/leftPanelTabStore.ts`            | views over the union         |
| `src/editor/LeftPanel.tsx`                   | caller clears removed        |
| `src/editor/MastersPanel.tsx`                | caller clears removed        |
| `src/editor/SpreadSections.tsx`              | caller clear removed         |
| `src/editor/MasterSection.tsx`               | cover clear removed          |
| `src/editor/editorSelection.test.tsx`        | order matrix + Masters       |
| `src/editor/leftPanelTabStore.test.ts`       | views, pick memory           |
| `e2e/craft-selection-masters.spec.ts`        | Browser check, paint         |
| `docs/roadmap/P5/craft-selection-masters.md` | Done note                    |

- Tests: matrix gains `masters`; e2e uses existing `e2e/fixtures/paintProbe.ts`.

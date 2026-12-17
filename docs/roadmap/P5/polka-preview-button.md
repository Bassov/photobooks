# polka-preview-button

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item polka-preview-button
Status: done

## Scope

Designer Spec rd-prod-w8 §9 P50b: the editor mounts `PreviewLayer` (`src/polka/editor/EditorScreen.tsx`) and the
bar's `Preview` is on (`src/polka/editor/frame/barModel.ts` `BAR_OFF` empty, `onPreview` opens `previewStore`;
`Bar.tsx` passes it to the kit's `TopBarView`). The "…" menu's `Preview` row, on with it, opens the Preview too.

- [x] B1: the bar's `Preview` button opens the Preview; `Close the book` then Esc returns with focus on the button
      (`e2e/polka-preview.spec.ts` B1).
- **Browser check:** `?ui=polka&testLibrary` → bar `Preview` → `Open the book` → `Close the book` → Esc: focus on
  `Preview`.

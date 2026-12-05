## Decisions

1. One folder per component under `uikit/next/src/frame/`, importing `src/ui/` only. Studio editor.css / kit.css rules ported unchanged; colours and radii are the new kit's tokens, no new tokens. `Button` / `Segmented` geometry overrides scoped by frame classes.
2. `EditorFrame`: grid `56px minmax(0,1fr) auto`, `container: editor / inline-size`; table `main` + inspector `aside` 300 (Design); tray `footer` 98 / 40. Nothing `position: fixed`.
3. `SpreadBar`: foundation `Toolbar`, `Pager`, the Toolbars card's two groups; bottom 16, centred; none on the whole book. Pager label is 4.38 px narrower than the Studio's (self-hosted font build): bars 646 / 487.
4. Scenario files collected by `import.meta.glob`, ordered by name; `pages/rd-frame.ts` derives `scenarios`, `built`, `demo`; `photo-bar` joins the registry once it has a file. Design opens the spread; Back returns to the whole book in Arrange.

## Touch-set & Test Plan

| Path                                                                     | Why            |
| ------------------------------------------------------------------------ | -------------- |
| `uikit/next/src/frame/BackButton/BackButton.tsx`                         | component      |
| `uikit/next/src/frame/BackButton/BackButton.css`                         | look           |
| `uikit/next/src/frame/BookTitle/BookTitle.tsx`                           | component      |
| `uikit/next/src/frame/BookTitle/BookTitle.css`                           | look           |
| `uikit/next/src/frame/EditorFrame/EditorFrame.tsx`                       | component      |
| `uikit/next/src/frame/EditorFrame/EditorFrame.css`                       | look           |
| `uikit/next/src/frame/ModeSwitch/ModeSwitch.tsx`                         | component      |
| `uikit/next/src/frame/ModeSwitch/ModeSwitch.css`                         | look           |
| `uikit/next/src/frame/SizeButton/SizeButton.tsx`                         | component      |
| `uikit/next/src/frame/SizeButton/SizeButton.css`                         | look           |
| `uikit/next/src/frame/SpreadBar/SpreadBar.tsx`                           | component      |
| `uikit/next/src/frame/SpreadBar/SpreadBar.css`                           | place          |
| `uikit/next/src/frame/SpreadBar/layouts.ts`                              | sample layouts |
| `uikit/next/src/frame/TableStandIn/TableStandIn.tsx`                     | scaffolding    |
| `uikit/next/src/frame/TableStandIn/TableStandIn.css`                     | look           |
| `uikit/next/src/frame/TopBar/TopBar.tsx`                                 | component      |
| `uikit/next/src/frame/TopBar/TopBar.css`                                 | look           |
| `uikit/next/src/frame/demo/FrameDemo.tsx`                                | live demo      |
| `uikit/next/src/frame/demo/sampleBook.ts`                                | sample book    |
| `uikit/next/src/frame/demo/state.ts`                                     | demo state     |
| `uikit/next/src/frame/scenarios/index.tsx`                               | glob           |
| `uikit/next/src/frame/scenarios/editor-chrome-toolbar/01-whole-book.tsx` | A01            |
| `uikit/next/src/frame/scenarios/editor-chrome-toolbar/02-spread.tsx`     | A02            |
| `uikit/next/src/frame/scenarios/editor-chrome-toolbar/03-design.tsx`     | A03            |
| `uikit/next/src/pages/rd-frame.ts`                                       | manifest       |
| `e2e/kit-next-frame-shell.spec.ts`                                       | R1 checks      |
| `e2e/kit-next-index.spec.ts`                                             | built rows     |

- Tests: e2e only (kit): empty / happy / interact at 1440 × 900, boxes ≤ 0.5 px, colours exact, demo card by paint; skill `ui-review`.

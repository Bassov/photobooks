## Decisions

1. `TableArea`: the kit's `Table` around the view's slot; camera only on a spread (content = the spread's size at
   100 %, fit room from `camera.ts`), still elsewhere; overlays in `bars`, outside the camera.
2. `status.ts`: only the sentences today's pill shows, `filmstrip` → `tray`.
3. Toasts: one `ToastRegion` in `EditorScreen` (not the bar's), placed by the kit's rule via `--pk-toast-bottom`
   from `EditorFrame`'s `tableRef`.
4. Narrow: `TopBarView` measures itself; no `narrow.ts`, no new door line.
5. E4: the bar loads the key face (`--font-code`) on mount, so the first keyed tooltip is placed at its real
   width.
6. e2e seam `frame/testing/frameTestApi.ts`, imported only under `VITE_TEST_FIXTURES` (folded out of deploy
   builds).

UI: kit `Table`, `StatusLine`, `ToastRegion`, `TopBarView` and their tokens (`docs/design.md`); no new tokens.
Empty / happy / interact e2e plus skill `ui-review`.

## Touch-set & Test Plan

| Path                                             | Why                              |
| ------------------------------------------------ | -------------------------------- |
| `src/polka/editor/EditorScreen.tsx`              | table, toast region, seam import |
| `src/polka/editor/EditorScreen.test.tsx`         | unit                             |
| `src/polka/editor/frame/TableArea.tsx`           | kit Table, camera on a spread    |
| `src/polka/editor/frame/TableArea.test.tsx`      | unit                             |
| `src/polka/editor/frame/status.ts`               | status line words                |
| `src/polka/editor/frame/status.test.ts`          | unit                             |
| `src/polka/editor/frame/Toasts.tsx`              | toast region place               |
| `src/polka/editor/frame/Toasts.test.tsx`         | unit                             |
| `src/polka/editor/frame/keyFont.ts`              | E4 cause                         |
| `src/polka/editor/frame/keyFont.test.ts`         | unit                             |
| `src/polka/editor/frame/Bar.tsx`                 | no own region; loads key face    |
| `src/polka/editor/frame/Bar.test.tsx`            | unit                             |
| `src/polka/editor/frame/testing/frameTestApi.ts` | e2e seam                         |
| `e2e/polka-editor-frame.spec.ts`                 | E2, E5–E8, E10                   |

- Reuse: kit parts above; `camera.ts`, `editorStatus.ts`.
- Tests: the units above; e2e Musts against the kit's scenarios.

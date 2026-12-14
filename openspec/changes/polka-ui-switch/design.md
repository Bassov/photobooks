## Decisions

1. `src/uiTree.ts`: `chooseUiTree(search, storage)` wraps every storage call in `try`; `loadUiTree(load, recover)` sends a chunk-load error to the `staleChunkReload` guard, else rethrows. No top-level await.
2. `main.tsx` sets `<html data-ui>`, then imports one tree: `oldTree.ts` (`app.css` + `mountPhotobooks`) or, after `holdUiScaleAtOne()`, `polka/mountPolka.tsx` (`kit.css` first; `mountPhotobooks` shape minus size; no `src/ui/` import).
3. `holdUiScaleAtOne()`: a module flag in `uiScale.ts`; while set, state is `{1,1}` and storage / `<html>` are untouched.
4. `startProductSession.ts` holds `App.tsx`'s effect body verbatim; both apps call it from `useEffect`.
5. `NotRebuilt`: kit `EmptyState` + `Link`, `href` from `presentInterfaceHref(location.href)`; `po-root` grid on kit `--paper`.

## Touch-set & Test Plan

| Path                                             | Why                          |
| ------------------------------------------------ | ---------------------------- |
| `src/main.tsx`                                   | root chooses                 |
| `src/main.test.ts`                               | both trees                   |
| `src/uiTree.ts`                                  | switch                       |
| `src/uiTree.test.ts`                             | §4.1 table                   |
| `src/oldTree.ts`                                 | old tree chunk               |
| `src/polka/mountPolka.tsx`                       | new tree mount               |
| `src/polka/mountPolka.test.tsx`                  | mount                        |
| `src/polka/PolkaApp.tsx`                         | surfaces                     |
| `src/polka/PolkaApp.test.tsx`                    | four surfaces                |
| `src/polka/screens/unsupported.tsx`              | stand-in                     |
| `src/polka/screens/welcome.tsx`                  | stand-in                     |
| `src/polka/screens/library.tsx`                  | stand-in                     |
| `src/polka/screens/editor.tsx`                   | stand-in                     |
| `src/polka/NotRebuilt.tsx`                       | stand-in                     |
| `src/polka/NotRebuilt.css`                       | placement                    |
| `src/editor/session/startProductSession.ts`      | shared start                 |
| `src/editor/session/startProductSession.test.ts` | four branches                |
| `src/App.tsx`                                    | calls start                  |
| `src/App.test.tsx`                               | follows move                 |
| `src/ui/uiScale.ts`                              | hold                         |
| `src/ui/uiScale.test.ts`                         | hold                         |
| `e2e/polka-ui-switch.spec.ts`                    | S1–S10                       |
| `docs/design.md`                                 | how to see the new interface |

Tests: the unit tests above; e2e S1–S10 (empty, happy, Tab + Enter); skill `ui-review` before push.

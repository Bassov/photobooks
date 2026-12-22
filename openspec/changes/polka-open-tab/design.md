## Decisions

1. Tab title: Polka's editor surface calls `useBookTabTitle()`; its cleanup and `index.html` give `Polka` on Start / Library. Arrange, Design, Masters and Finish are inside that surface.
2. `mountPolka` installs `installStaleChunkReload()` once for the page's life (no effect): the same recovery singleton as the old tree (save via `flushBeforeReload`, one reload per 60 s).
3. `PreviewChunkBoundary` around the lazy Preview: on a chunk error the editor stays, `recover()` runs; when it declines, a standing toast offers `Reload` (`reloadNow`), then `Reload anyway` if saving fails. React `lazy` keeps the rejection, so the Preview stays failed until reload. Other errors rethrow.
4. Specs: `preview-hosting` "Stale chunk recovery" already states save, one reload per 60 s and the Reload fallback for any editor part; only the tab title gets a delta (`editor-shell`).

## Touch-set & Test Plan

| File                                                         | Why       |
| ------------------------------------------------------------ | --------- |
| `src/polka/screens/editor.tsx`                               | title     |
| `src/polka/screens/editor.test.tsx`                          | unit      |
| `src/polka/mountPolka.tsx`                                   | recovery  |
| `src/polka/mountPolka.test.tsx`                              | unit      |
| `src/polka/preview/PreviewLayer.failed.test.tsx`             | unit      |
| `src/polka/preview/PreviewLayer.tsx`                         | boundary  |
| `src/polka/preview/PreviewChunkBoundary.tsx`                 | new       |
| `src/polka/preview/PreviewChunkBoundary.test.tsx`            | unit      |
| `e2e/polka-open-tab.spec.ts`                                 | Done when |
| `openspec/changes/polka-open-tab/specs/editor-shell/spec.md` | delta     |

- Reuse: `bookTabTitle.ts`, `staleChunkSession.ts`, `staleChunkReload.ts`, `say`/`take`, `openProduct`/`dispatch`.
- Tests: unit with mocked `staleChunkSession`; e2e on `/?ui=polka&testLibrary` for title, one reload with the edit kept, second-failure Reload.

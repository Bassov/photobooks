## Decisions

1. `importFolderIntoBook` stores handle + binding before the first photo, marked `reading` ('making' or 'folder'); a folder read ends the mark in its own book, a making after `placeMadeBook`.
2. Restore, regrant (existing `requestPermission` path, nothing new) and Check for new photos pass the mark to `startFolderRescan`: progress `read: true` → `Reading photos` (`useTrayRun.ts`, not `TrayHost.tsx`); at its end a making is placed if nothing is, then the mark goes. Cancelled runs keep it.
3. A failed making clears its binding and deletes its book.
4. `readHold` (`window.__pbHoldRead`, DEV/test builds only) holds the read before a batch for e2e.

## Touch-set & Test Plan

| File                                                   | Why                                        |
| ------------------------------------------------------ | ------------------------------------------ |
| `src/editor/session/bookFromFolder.ts`                 | bind first, mark, clean-up, resume placing |
| `src/editor/photoRootSession.ts`                       | mark, rescan reads on                      |
| `src/project/session/browserSourceRootHandles.ts`      | `reading` field                            |
| `src/polka/editor/tray/useTrayRun.ts`                  | row kind                                   |
| `src/editor/readHold.ts`                               | e2e seam                                   |
| `src/editor/readHold.test.ts`                          | seam                                       |
| `src/editor/session/bookFromFolder.test.ts`            | order, clean-up                            |
| `src/editor/photoRootSession.test.ts`                  | resume paths                               |
| `src/project/session/browserSourceRootHandles.test.ts` | round-trip                                 |
| `src/polka/editor/tray/useTrayRun.test.ts`             | row kind                                   |
| `e2e/polka-reload-read.spec.ts`                        | held reloads                               |
| `e2e/polka-cover-photo.spec.ts`                        | #1428 wait gone                            |
| `e2e/polka-saving-reopen.spec.ts`                      | #1434 waits gone                           |

- Reuse: `startFolderRescan`, `fillBook`, `pixelsAt`.
- Tests: unit as listed; e2e paints tiles, records tray rows.

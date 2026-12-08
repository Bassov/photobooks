## Decisions

1. `buildSiteTree` returns `incomplete`: page dirs (`books/<16 hex>/`) of books with a shown photo that has no exported sources (no hash or no derivative).
2. The worker passes `carry` = `incomplete` minus the open book's dir; the open book is never carried.
3. `publishSite` carries only dirs whose `index.html` is remote: it drops local files under them and keeps every remote key under them plus every remote key outside `books/`. `planUpload(local, remote, keep)` never deletes a kept key (required argument).
4. The done message carries `removedFrom` (the open book's title); the text reads ", N removed from “Title”". With 3, a delete never touches a file another published page links.
5. Security: the keep set only removes deletes (no new writes); `removedFrom` is a plain string rendered as React text.

## Touch-set & Test Plan

| File                                        |
| ------------------------------------------- |
| `src/site/export/buildSiteTree.ts`          |
| `src/site/export/types.ts`                  |
| `src/publish/uploadPlan.ts`                 |
| `src/publish/publishSite.ts`                |
| `src/publish/publisher.ts`                  |
| `src/publish/publish.worker.ts`             |
| `src/editor/publish/publishText.ts`         |
| `src/publish/publish.worker.test.ts`        |
| `src/publish/uploadPlan.pbt.test.ts`        |
| `src/publish/publishSite.test.ts`           |
| `src/editor/export/exportSiteRun.test.ts`   |
| `src/editor/publish/publishText.test.ts`    |
| `src/editor/publish/startPublish.test.ts`   |
| `src/site/export/writeSiteTree.test.ts`     |
| `src/site/export/writeSiteTree.pbt.test.ts` |

- Unit: worker publishes A then B with A unhashed → no delete of A's keys, A's page bytes kept (red on main); PBT no kept key deleted; `publishSite` carries only remote dirs; `incomplete` via the changed `exportSiteRun` test; done-line text. No e2e (no UI change).

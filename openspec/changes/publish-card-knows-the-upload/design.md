## Decisions

1. The online record is `books[id].onlineAt` in `library.json`: the hosting `publicBaseUrl` without a trailing slash. `markOnline` writes it for every still-published book of the uploaded site; `publishBook` (a folder save) keeps it; `unpublishBook` drops it. The card's online line is `isBookOnlineAt(meta, id, hosting.publicBaseUrl)`, so a changed hosting address reads as not online.
2. `commitFreeze(frozen, onlineAt?)` writes status (and, for an upload, the record) in one `updateLibrary`. A refused or thrown write keeps the write owed instead of dropping it.
3. `runPublishBook`: a refused record after an upload ends `failed` with `code: 'other'` (the card's existing "Something went wrong." + Try again). The finished upload is kept per freeze; Try again with the same freeze and address only retries the record, with no worker run. With another address it uploads again.

## Touch-set & Test Plan

| File                                             | Why                                                           |
| ------------------------------------------------ | ------------------------------------------------------------- |
| `src/project/types.ts`                           | `onlineAt` on `BookPublishEntry`                              |
| `src/project/libraryDocument.ts`                 | parse keeps `onlineAt`                                        |
| `src/project/publish.ts`, `src/project/index.ts` | `markOnline`, `isBookOnlineAt`; status writes keep the record |
| `src/editor/export/exportSiteRun.ts`             | `commitFreeze` takes the address, keeps a failed write owed   |
| `src/editor/publish/startPublish.ts`             | record after upload, failure, Try again without re-upload     |
| `src/polka/finish/PublishCard.tsx`               | online line from the record at the hosting address            |
| `e2e/polka-publish-online.spec.ts`               | card after a folder save and after a publish (fake hosting)   |

- Reuse: `publishBook` / `updateLibrary` / the existing failure words.
- Tests: unit tests in `exportSiteRun.test.ts` (folder save, upload, refused record + Try again, second book), `PublishCard.test.tsx`, `publish.test.ts`, `libraryDocument.test.ts` (reload); one e2e spec.

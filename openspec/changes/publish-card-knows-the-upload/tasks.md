## Implementation

- [x] 1. `library.json` online record: `onlineAt` on the book entry, parsed and kept on reload; `markOnline` / `isBookOnlineAt` (`src/project/publish.test.ts`, `src/project/libraryDocument.test.ts`).
- [x] 2. `commitFreeze(frozen, onlineAt?)` writes the record for an upload only and keeps a refused write owed (`src/editor/export/exportSiteRun.test.ts` "the online record of an upload").
- [x] 3. `runPublishBook`: refused record → failed with Try again; Try again writes it without an upload; another address uploads again (`src/editor/export/exportSiteRun.test.ts` "the online record of an upload").
- [x] 4. Publish card reads the record at the hosting's address (`src/polka/finish/PublishCard.test.tsx` "a book only saved to a folder is not online", "… another address …").
- [x] 5. e2e: the card after a folder save and after a publish against the fake hosting, also after a reload (`e2e/polka-publish-online.spec.ts`; fails on the old card at the folder-save step).

## Manual test scenarios

1. Never published, hosting connected: seen "… goes to books.example.com" (Playwright walk `e2e/polka-publish-online.spec.ts`, DOM text, no screenshot).
2. Save the website to a folder (no PUT to the bucket): seen still "goes to", no "is at".
3. Publish to the fake bucket: Done; at rest seen "… is at books.example.com"; after a reload the same.
4. Hosting at another address: unit only (`PublishCard.test.tsx`): "goes to" the new host.
5. Library locked at the end of an upload: unit only (`exportSiteRun.test.ts`): failed "Something went wrong." with Try again; Try again ends Done with no upload.

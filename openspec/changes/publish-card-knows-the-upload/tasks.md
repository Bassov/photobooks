## Implementation

- [x] 1. `library.json` online record: `onlineAt` on the book entry, parsed and kept on reload; `markOnline` / `isBookOnlineAt` (`src/project/publish.test.ts`, `src/project/libraryDocument.test.ts`).
- [x] 2. `commitFreeze(frozen, onlineAt?)` writes the record for an upload only and keeps a refused write owed (`src/editor/export/exportSiteRun.test.ts` "the online record of an upload").
- [x] 3. `runPublishBook`: refused record → failed with Try again; Try again writes it without an upload; another address uploads again (same file).
- [x] 4. Publish card reads the record at the hosting's address (`src/polka/finish/PublishCard.test.tsx`).
- [ ] 5. e2e: the card after a folder save and after a publish against the fake hosting, also after a reload.

## Manual test scenarios

1. Never published, hosting connected: the card says "“…” goes to <host>".
2. Save the website to a folder: the card still says "goes to".
3. Publish: Done; back at rest the card says "“…” is at <host>"; after a reload too.
4. Change the hosting to another address: the card says "goes to" the new host.
5. Library locked at the end of an upload: failed "Something went wrong." with Try again; Try again ends Done with no upload.

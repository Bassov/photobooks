## Implementation

- [x] 1. Spec delta `editor-shell`: photo folder plus relink folders; one Allow access asks for each withheld folder. (`specs/editor-shell/spec.md`, da087a60)
- [x] 2. Relink remembers the picked folder under its relink root (`rescan.ts`, `ReviewHost.tsx`, `photoRootSession.ts`). (`src/editor/relink/rescan.test.ts` "Relink remembers the folder…", 4698a564)
- [x] 3. Open restores granted relink roots (size+mtime match) and withholds `prompt` ones; inference skips relink roots. (`src/editor/photoRootSession.test.ts` "a folder photos were relinked from", 4698a564)
- [x] 4. Allow access asks for withheld relink folders after the photo folder; detect skips withheld relink roots. (`src/editor/photoRootSession.test.ts` "Chrome asks again…", "a refused photo folder…", 4698a564)
- [x] 5. Unit tests and e2e X3 reload + X7 second folder gone. (`e2e/polka-missing-files.spec.ts`; red at :363 / :398 with the fix reverted)

## Manual test scenarios

Playwright walk with OPFS folders and a permission double (the tray's DOM read after each step):

1. One relink folder beside the photo folder: p01 relinked from Away, p02 still in Gone, reload. Seen: `1 missing`, p01 tile `ready`, p02 `missing`. (walk-w1.png)
2. Two relink folders: p01 from Away, p02 from Gone, reload. Seen: no missing link, both tiles `ready`.
3. Second folder gone: Gone removed, reload. Seen: `1 missing`, p01 `ready`, p02 `missing`. (walk-w3.png)
4. Access refused: Trip and Away ask again. One Allow access asked `["Trip","Away"]`; Away was refused, so the tray kept Allow access, said "Access to Trip was refused." and showed no tiles. The next click asked only `["Away"]`, then `1 missing` and p01 `ready`. A new visit with both granted asked `["Trip","Away"]` from one click. (walk-w4-refused.png)
5. Change photo folder afterwards: relink from Away, then Change to Other. Seen: p01 `ready`, and after a reload p01 is still `ready`. Trip's other placed photos are missing, as before this change. (walk-w5.png)

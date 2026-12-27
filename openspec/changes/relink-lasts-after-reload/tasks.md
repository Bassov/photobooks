## Implementation

- [ ] 1. Spec delta `editor-shell`: photo folder plus relink folders; one Allow access asks for each withheld folder.
- [ ] 2. Relink remembers the picked folder under its relink root (`rescan.ts`, `ReviewHost.tsx`, `photoRootSession.ts`).
- [ ] 3. Open restores granted relink roots (size+mtime match) and withholds `prompt` ones; inference skips relink roots.
- [ ] 4. Allow access asks for withheld relink folders after the photo folder; detect skips withheld relink roots.
- [ ] 5. Unit tests (`photoRootSession.test.ts`, `rescan.test.ts`) and e2e X3 reload + X7 second folder gone.

## Manual test scenarios

1. One folder: two photos missing, relink one from Away, reload: 1 missing, relinked photo shown.
2. Two folders: relink from Away and from Gone, reload: nothing missing.
3. Second folder gone: relink from two folders, remove one, reload: 1 missing.
4. Access refused: (unit only: OPFS doubles are always granted) refused relink folder stays withheld.
5. Change photo folder afterwards: relinked photos stay present after Change and a reload.

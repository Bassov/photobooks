# polka-switch-back

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item polka-switch-back
Status: done

`Switch back` after Change folder cannot bring the previous library back (rd-prod-w1 Must L9):
`resolveLibraryIdForHandle` always returned the default id and the session kept no record of the library a change of
folder left.

## Scope

- [ ] `resolveLibraryIdForHandle` returns the id remembered for that folder (bound id first, then the default; same
      entry), a folder never seen before still gets the default id.
- [ ] Session entry `switchBackLibrary()` (`src/editor/projectSession.ts`) rebinds the library the last change of
      folder (`changeLibraryFolder` / `chooseLibraryFolder`) left, once; the UI wiring and the L9 e2e come after #1139.
- [ ] Unit tests in `src/editor/projectSession.test.ts`: A (9 books) → change folder to B → switch back → A's id, 9
      books, persisted ids are A's; an unseen folder still gets the default id.
- **Browser check:** none here (no UI change); the L9 e2e lands with the follow-up UI wiring.

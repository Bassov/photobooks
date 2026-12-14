# polka-start-session

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item polka-start-session
Status: done

## Scope

`[prep]` P04s of `rd-prod-w1` (spec §4, §2, §10): two session facts the new Start screens need. No `src/polka/**`
or `uikit/**` file is touched; the old welcome keeps working.

- [ ] `ProjectSessionSnapshot.libraryMissing`: true when a remembered library (id + label) is not found: (a) the
      restore's recall says `not-found` while a label is stored, or the recalled folder's root read throws
      `NotFoundError`; (b) a listing or book read fails with `not-found` (or a listing comes back empty) while the
      library is open and its root read throws `NotFoundError`. Case (a) no longer forgets the library.
      `retryLibrary()` reruns the restore; `changeLibraryFolder()` (any successful bind) clears it.
- [ ] Copies: `duplicateBookInLibrary` names `<title> (copy)`, then `(copy 2)`, `(copy 3)`… (first free number;
      titles compared trimmed, case-exact).
- **Browser check:** none (no UI). Chromium's report of a deleted folder (permission `granted`, every read
  `NotFoundError`) is pinned by a unit test of the root probe.

## Done when

- `libraryActivation.test.ts`: the forgetting case is kept with `libraryMissing` true; cases for (b),
  `retryLibrary` found / not found, `changeLibraryFolder` clears.
- `projectSession.test.ts`: copy names `(copy)`, `(copy 2)`, `(copy 3)`, a gap filled first, trimmed comparison.
- `pnpm typecheck`, `pnpm test`, `pnpm deps`, `pnpm knip` green; stryker-diff at the gate on the changed files.

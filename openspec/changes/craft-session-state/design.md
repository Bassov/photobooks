# Design: craft-session-state

The session's state lives in 31 module-level `let`s in `src/editor/projectSession.ts` (2060 lines; `:166`–`:217`, `:335`, `:475`, `:1376`) plus 5 nullable `let`s in `bookLockController.ts` (`:92`–`:96`) and `restoreSettled` in `libraryActivation.ts` (`:122`). The two controllers reach it through host interfaces: `LibraryActivationHost` (`libraryActivation.ts:21`–`:91`, **51** members today; it was 47 when the craft review counted) and `BookLockControllerHost` (`bookLockController.ts:17`–`:67`, **32** members). `buildLibraryActivationHost` (`projectSession.ts:338`) and `buildBookLockHost` (`:239`) each write their own copy of the `setLibraryId` label lookup and of the `rememberLibraryHandle` label update. Access phase, surface and status types are declared once in `projectSession.ts:114`–`:121` and again in `libraryActivation.ts:10`–`:19` and `bookLockController.ts:24`.

## Decisions

1. **One state value, named `EditorSessionState`.** The name `SessionState` is taken: it is the persisted-session port from `src/project` (`projectSession.ts:166`, `openspec/specs/session-state/`). The new type lives in a pure module, `src/editor/session/sessionState.ts`. It is a tagged union on `phase` (shape below) plus a small `SessionUi` record for fields that do not depend on the phase. `projectSession.ts`'s public API and `ProjectSessionSnapshot` stay as they are: the snapshot is computed by a pure `toSnapshot(state, ui, savePhase)`.
2. **Named transitions, pure.** Each transition is a pure function `(state, args) → state` in `sessionState.ts`. A thin `sessionStore.ts` holds the current value and applies a transition. It emits once per changed snapshot, with the equality `refreshSnapshot` uses today (`:526`). It also runs the effects today's setters fire (persist ids, bind templates/profiles/site storage, look up the library label). Those effects run once in the store, so neither host keeps a copy of them.
3. **Hosts keep only real ports.** After step 5, a controller takes `{ store, save, doc, ports }` plus its sibling controller as a direct dependency. It no longer takes get/set pairs or `emit`, and it imports pure helpers (`humanMessageForCode`, `handleDisplayLabel`, `createEmptyLibraryBook`, `DEFAULT_LIBRARY_ID`) instead of passing them through the host. `ports` is `SessionPorts`: picker, permission, storage factory, persisted-session port, tab-id storage, ids, asset upgrade, editor status line. `save` is the autosave controller plus `dirty` / `editGeneration` / `saveEpoch` behind named operations (`flushBeforeRelease`, `cancel`, `reset`, `invalidate`, `run`). `doc` is the book-store bridge (`getBook`, `withoutDirtyTracking[Async]`, `resetOpenBookState`).
4. **Verbatim rule.** The rule from #106 holds: no "simplify". Every step keeps await order, early returns and failure rollbacks byte-for-byte in sequence. Only the setter calls are replaced, each by the one transition that makes the same writes. Where one transition replaces several setters, it writes the same fields in the same order. The step-1 tests compare the snapshot after each await.
5. **The per-book reset** (`resetOpenBookState()`, from review-f17-book-session-reset; its stated intent: one per-book reset entry, used by every switch path, and every store that leaks registers with it) is the `doc` port's only reset. Today each of these paths writes its own book-reset sequence (`resetBookStore` + `clearAssetSources` + `setDirty(false)` + `resetAutosave`): `clearLockedPlaceholderDocument` (step 4), `releaseOpenBookForNewLibrary`, the `bindLibrary` / `openBookFromHome` rollbacks, `clearStaleRestoreState` and `keepMissingLibrary` (step 5), `leaveEditorForLibrary` and `createBookInLibrary` (step 6). Each sequence becomes that one call. If f17 lands with another name or signature, the steps adopt it as merged.
6. **Mutation.** `projectSession.ts` stays in `mutation.temporaryExcludes` (`quality/gates.json:29`, `stryker.config.mjs:26`, `stryker.mutate.md:14`) until step 7. Each earlier step moves logic into modules that `stryker:diff` mutates: new `sessionState.ts` / `sessionStore.ts`, and the touched `libraryActivation.ts` / `bookLockController.ts`. The excluded file shrinks to wiring. Lifting it first would mutate 2060 lines of code that is about to move (FSA default branches show as no-coverage in the unit env, see `stryker.mutate.md:14`), and those survivors would be wasted. Step 7 lifts the exclude and closes `docs/backlog/project-session-mutation.md`.

## `EditorSessionState` shape

```ts
interface BoundLibrary {
  id: string
  storage: LibraryStorage
  label: string | null
  missing: boolean
}
interface OpenBook {
  id: string
  lock: BookLock
} // held lock lives here (was heldBookLock)

type EditorSessionState =
  | { phase: 'restoring' } // restorePending: true, before tryRestore settles
  | { phase: 'unsupported' }
  | { phase: 'no-library'; remembered: { id: string; missing: boolean } | null } // welcome
  | {
      phase: 'access-required'
      libraryId: string
      bookId: string | null
      library: BoundLibrary | null
    } // pendingRegrant*, permission-required
  | { phase: 'library'; library: BoundLibrary; view: 'library' | 'welcome' } // bound, no book
  | { phase: 'book-blocked'; library: BoundLibrary; blockedBookId: string } // locked-elsewhere
  | { phase: 'book-open'; library: BoundLibrary; book: OpenBook } // editor
  | { phase: 'session-only'; library: BoundLibrary | null } // startSessionEditor / openSessionOnlyBook
  | { phase: 'switching'; library: BoundLibrary | null; from: OpenBook | null } // flush + release in flight

interface SessionUi {
  status: ProjectSessionStatus // 'error' kept here; 'open'/'idle' derived
  homeError: string | null
  actionBusy: boolean
  preferredLibraryId: string | null
  recentsRevision: number
}
```

Every snapshot field is derived from these: `libraryOpen`, `libraryId`, `bookId`, `accessPhase`, `blockedBookId`, `surface`, `restorePending`, `libraryLabel` and `libraryMissing`. Test seams that write fields directly (`setSurfaceForTests`, `setAccessPhaseForTests`, `patchProjectSessionSnapshotForTests`) become transitions that only tests use. `externalBookLock` (the test-only `holdExternalBookLockForTests` seam) stays in its own closure field. Step 1 records which (phase, surface, accessPhase) tuples occur today. If a tuple does not fit this shape, step 2 changes the union to fit it. The behaviour stays as it is.

## Transitions → today's code

| Transition                            | From → to                                                       | Today (`PS` = `projectSession.ts`, `LA` = `libraryActivation.ts`, `BL` = `bookLockController.ts`)                                                                          |
| ------------------------------------- | --------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `restoreSettled(result)`              | restoring → no-library / library / book-open / access-required  | `LA` `tryRestore` :703 (`setRestorePending`), `clearStaleRestoreState` :662, `keepMissingLibrary` :677; `PS` `tryRestore` :2053, `retryLibrary` :2058                      |
| `unsupported()`                       | any → unsupported                                               | `PS` `enterUnsupportedSurface` :799                                                                                                                                        |
| `libraryBound(library, mode)`         | no-library / library / access-required → library (or book-open) | `LA` `bindLibrary` :291 (via `createLibrary` :391, `openLibrary` :427, `activateLibraryAfterBind` :242); `PS` `attachLibraryForTests` :1105; `BL` `regrantWithHandle` :140 |
| `libraryBindFailed(code)`             | → no-library (rollback)                                         | `LA` `bindLibrary` :315, :334                                                                                                                                              |
| `libraryReleased()`                   | book-open / library → switching → no-library                    | `LA` `releaseOpenBookForNewLibrary` :371                                                                                                                                   |
| `accessRequired(libraryId, bookId)`   | no-library / library → access-required                          | `LA` `selectRecentLibrary` :473, `openBookFromHome` :586; `PS` `setPermissionRequiredAccess` :634                                                                          |
| `regranted(library)`                  | access-required → library                                       | `BL` `regrantWithHandle` :171–:176, `regrantLibrary` :224                                                                                                                  |
| `bookOpened(book, lock)`              | library / switching → book-open                                 | `BL` `takeBookLock` :134 + `LA` `activateLoadedBook` :133, `openBoundLibraryBook` :512, `adoptCurrentBookInLibrary` :163; `PS` `createBookInLibrary` :1143                 |
| `bookBlocked(bookId)`                 | library / switching → book-blocked                              | `BL` `takeBookLock` :124–:129                                                                                                                                              |
| `leavingBook()` / `bookLeft()`        | book-open → switching → library                                 | `PS` `leaveEditorForLibrary` :1051 (flush → `cancelFolderRescan` → release → rebind storage)                                                                               |
| `bookDeleted(id)`                     | book-open(id) → library; else unchanged                         | `PS` `deleteBookInLibrary` :1886                                                                                                                                           |
| `libraryMissing()` / `libraryFound()` | library → library (`missing`)                                   | `LA` `checkLibraryFolder` :690; `bindLibrary` :302, `openBookFromHome` :605                                                                                                |
| `labelResolved(id, label)`            | any with library `id` → same                                    | both `setLibraryId` copies (`PS` :283, :420) and both `rememberLibraryHandle` copies (`PS` :306, :372)                                                                     |
| `sessionOnlyOpened()`                 | no-library / library → session-only                             | `PS` `startSessionEditor` :1992, `openSessionOnlyBook` :2017                                                                                                               |
| `reset()`                             | any → restoring (prod) / no-library (tests)                     | `PS` `resetProjectSessionForTests` :913                                                                                                                                    |

## Member table (51 + 32 = 83)

Kind: **S** = state get/set; **P** = port (I/O or platform); **C** = callback into another session part (save, locks, book store, emit); **H** = pure helper or constant. "After" says where it lives once the change is complete.

### `LibraryActivationHost` (51: S 18, P 16, C 13, H 4)

| #   | Member                          | Kind | After                                                                   |
| --- | ------------------------------- | ---- | ----------------------------------------------------------------------- |
| 1   | `withActionBusy`                | C    | `store.busy(task)`; `actionBusy` in `SessionUi`                         |
| 2   | `pickDirectory`                 | P    | `ports.pickDirectory`                                                   |
| 3   | `createStorageFromHandle`       | P    | `ports.createStorage`                                                   |
| 4   | `resolveLibraryIdForHandle`     | P    | `ports.resolveLibraryId`                                                |
| 5   | `flushPendingSaveBeforeRelease` | C    | `save.flushBeforeRelease`                                               |
| 6   | `releaseHeldBookLock`           | C    | `locks` (direct dep); lock on `OpenBook.lock`                           |
| 7   | `takeBookLock`                  | C    | `locks` (direct dep) → `bookOpened` / `bookBlocked`                     |
| 8   | `setPendingRegrant`             | S    | state: `access-required` phase                                          |
| 9   | `clearBlockedAndPending`        | S    | removed: any transition out of `access-required` / `book-blocked`       |
| 10  | `resetAutosave`                 | C    | `save.reset`; inside `resetOpenBookState` where it is a book reset      |
| 11  | `cancelAutosave`                | C    | `save.cancel`                                                           |
| 12  | `persistIds`                    | C    | removed: store effect on id change                                      |
| 13  | `clearPersistedIdKeys`          | C    | removed: same store effect (ids → null)                                 |
| 14  | `setActiveIds`                  | P    | `ports.session` (called by the store effect)                            |
| 15  | `getActiveIds`                  | P    | `ports.session`                                                         |
| 16  | `rememberLibraryHandle`         | P    | `ports.session`; label update → `labelResolved`                         |
| 17  | `recallLibraryHandle`           | P    | `ports.session`                                                         |
| 18  | `peekLibraryHandle`             | P    | `ports.session`                                                         |
| 19  | `getLibraryLabel`               | P    | `ports.session`                                                         |
| 20  | `libraryFolderMissing`          | P    | `ports.libraryFolderMissing`                                            |
| 21  | `setLibraryMissing`             | S    | state: `BoundLibrary.missing` (`libraryMissing` / `libraryFound`)       |
| 22  | `handleDisplayLabel`            | H    | import                                                                  |
| 23  | `humanMessageForCode`           | H    | import                                                                  |
| 24  | `setHomeError`                  | S    | `SessionUi.homeError`                                                   |
| 25  | `setStatus`                     | S    | `SessionUi.status` (error); idle / open derived from phase              |
| 26  | `setEditorStatus`               | P    | `ports.editorStatus` (editor chrome, outside the session)               |
| 27  | `setPermissionRequiredAccess`   | S    | transition `accessRequired`                                             |
| 28  | `getAccessPhase`                | S    | derived from phase                                                      |
| 29  | `setAccessPhase`                | S    | removed: derived from phase                                             |
| 30  | `setSurface`                    | S    | removed: derived from phase (+ `library.view`)                          |
| 31  | `emit`                          | C    | removed: the store emits per transition                                 |
| 32  | `getStorage`                    | S    | state: `BoundLibrary.storage`                                           |
| 33  | `setStorage`                    | S    | `libraryBound` / `libraryReleased`; template/profile/site bind = effect |
| 34  | `getLibraryId`                  | S    | state: `BoundLibrary.id`                                                |
| 35  | `setLibraryId`                  | S    | transitions; label lookup = store effect                                |
| 36  | `getBookId`                     | S    | state: `OpenBook.id`                                                    |
| 37  | `setBookId`                     | S    | `bookOpened` / `bookLeft` / `bookBlocked`                               |
| 38  | `setDirty`                      | S    | `save` (reset inside `resetOpenBookState`)                              |
| 39  | `getBook`                       | P    | `doc.getBook`                                                           |
| 40  | `resetBookStore`                | P    | `doc.resetOpenBookState` (f17)                                          |
| 41  | `withoutDirtyTracking`          | C    | `doc.withoutDirtyTracking`                                              |
| 42  | `withoutDirtyTrackingAsync`     | C    | `doc.withoutDirtyTrackingAsync`                                         |
| 43  | `clearAssetSources`             | C    | inside `doc.resetOpenBookState` (f17)                                   |
| 44  | `createEmptyLibraryBook`        | H    | import                                                                  |
| 45  | `nowId`                         | P    | `ports.nowId`                                                           |
| 46  | `upgradeSessionAssets`          | P    | `ports.upgradeSessionAssets`                                            |
| 47  | `readPersistedIds`              | P    | `ports.tabIds.read`                                                     |
| 48  | `setRestorePending`             | S    | removed: `restoring` phase                                              |
| 49  | `setPreferredLibraryId`         | S    | `SessionUi.preferredLibraryId`                                          |
| 50  | `defaultLibraryId`              | H    | import `DEFAULT_LIBRARY_ID`                                             |
| 51  | `onBookActivated?`              | C    | store effect on `bookOpened` (leave copy + photo folder restore)        |

### `BookLockControllerHost` (32: S 11, P 9, C 9, H 3)

| #   | Member                           | Kind | After                                                      |
| --- | -------------------------------- | ---- | ---------------------------------------------------------- |
| 1   | `cancelAutosave`                 | C    | `save.cancel`                                              |
| 2   | `resetAutosave`                  | C    | `save.reset`                                               |
| 3   | `getSavePhase`                   | S    | `save.phase()`                                             |
| 4   | `bumpSaveEpoch`                  | S    | `save.invalidate()` (epoch stays session-wide, monotonic)  |
| 5   | `clearLockedPlaceholderDocument` | C    | `doc.resetOpenBookState` with the locked placeholder (f17) |
| 6   | `setAccessPhase`                 | S    | removed: `book-blocked` / `access-required` phases         |
| 7   | `setBookId`                      | S    | `bookBlocked` / `bookOpened`                               |
| 8   | `getBookId`                      | S    | state: `OpenBook.id`                                       |
| 9   | `persistIds`                     | C    | removed: store effect                                      |
| 10  | `setEditorStatus`                | P    | `ports.editorStatus`                                       |
| 11  | `emit`                           | C    | removed: the store emits                                   |
| 12  | `getStorage`                     | S    | state: `BoundLibrary.storage`                              |
| 13  | `setStorage`                     | S    | `regranted`                                                |
| 14  | `getLibraryId`                   | S    | state: `BoundLibrary.id` / `access-required.libraryId`     |
| 15  | `setLibraryId`                   | S    | `regranted`; label lookup = store effect                   |
| 16  | `setHomeError`                   | S    | `SessionUi.homeError`                                      |
| 17  | `setStatusError`                 | S    | `SessionUi.status`                                         |
| 18  | `runSave`                        | C    | `save.run`                                                 |
| 19  | `createStorageFromHandle`        | P    | `ports.createStorage`                                      |
| 20  | `rememberLibraryHandle`          | P    | `ports.session`; label → `labelResolved`                   |
| 21  | `peekLibraryHandle`              | P    | `ports.session`                                            |
| 22  | `handlesReferToSameDirectory`    | H    | import (moved from `PS` :753 to a helper)                  |
| 23  | `handleDisplayLabel`             | H    | import                                                     |
| 24  | `bindLibrary`                    | C    | `activation` (direct dep)                                  |
| 25  | `resolveLibraryIdForHandle`      | P    | `ports.resolveLibraryId`                                   |
| 26  | `readPersistedIds`               | P    | `ports.tabIds.read`                                        |
| 27  | `activateLoadedBook`             | C    | `activation` (direct dep)                                  |
| 28  | `withActionBusy`                 | C    | `store.busy`                                               |
| 29  | `humanMessageForCode`            | H    | import                                                     |
| 30  | `acquireBookLock`                | P    | `ports.session.acquireBookLock`                            |
| 31  | `pickDirectory`                  | P    | `ports.pickDirectory`                                      |
| 32  | `requestReadwritePermission`     | P    | `ports.requestReadwritePermission`                         |

The 5 controller `let`s: `heldBookLock` → `OpenBook.lock`; `blockedBookId` → `book-blocked`; `pendingRegrantLibraryId` / `pendingRegrantBookId` → `access-required`; `externalBookLock` stays (test seam). The two controllers depend on each other (`bindLibrary` / `activateLoadedBook` ↔ `takeBookLock` / `releaseHeldBookLock`). `projectSession.ts` wires that cycle once: it creates the lock controller with a lazy `activation` reference.

## Touch-set & Test Plan

- Files (this change): `openspec/changes/craft-session-state/{proposal,design,tasks}.md`, `docs/roadmap/P5/craft-session-state.md`. Spec delta `specs/editor-shell/spec.md` (ADDED "One consistent open-session phase"): it writes down invariants that hold today. Step 1's tests are its scenarios. It syncs into `openspec/specs/` when step 7 archives this change.
- Reuse: `createMemoryLibraryStorage`, `createMemorySessionState`, `createFakeBrowserDirectory`, the existing host fakes in `libraryActivation.test.ts` / `bookLockController.test.ts`, and `src/project/session/sessionState.contract.test-helpers.ts`.
- Safety net, added before anything moves (step 1):
  - A table-driven unit suite runs every public `projectSession.ts` entry (create / open / select recent / open book / leave / create / delete book / regrant / restore / session-only), including its failure branches: picker cancel, permission denied, locked elsewhere, flush error, folder missing. After each entry it records the derived snapshot tuple `(libraryOpen, libraryId, bookId, accessPhase, blockedBookId, surface, status.kind, restorePending, libraryMissing)`.
  - A pure `checkSessionInvariants(snapshot)` with a PBT runs on random sequences of public calls against memory fakes. Examples: `locked-elsewhere ⇒ bookId === null ∧ blockedBookId ≠ null`; `bookId ≠ null ⇒ libraryOpen`; `surface 'library' ⇒ libraryId ≠ null`.
  - Every later step must keep both green with no edits.
- Mutation: `stryker:diff` on each step's new or touched modules, at or above the diff threshold. Step 7 lifts `projectSession.ts` from the excludes.
- E2e per step: `pnpm test:e2e:changed:quiet`, plus `e2e/library-screens.spec.ts`, `e2e/permissions-locks.spec.ts`, `e2e/recents-home.spec.ts`, `e2e/library-two-tabs.spec.ts` and `e2e/design-create-library-chrome.spec.ts`, run once before push.

## Decisions

1. Snapshot → step (`startState.firstRunStep`): `permission-required` → A03, `libraryMissing` → A04, surface `library` → A02, else A01. `restorePending` or the first listing → the bar alone, `aria-busy` on the kit root.
2. `LibraryScreen` lists per `libraryId:recentsRevision`: 0 books → A02; books or a failed listing → stand-in (P05).
3. Focus: a module-level last step spans the `welcome` ↔ `library` remount; a new step focuses the yellow button; none on load.
4. Toasts: key `start-error`; lock and `homeError` sentences; storage-unavailable carries `Try again` → `tryRestore()`. Drop is a no-op until P07b; `Shortcuts`/`Settings` off.
5. Security: prints are plain `<img>` from the sample host; `public/_headers` unchanged (COEP `credentialless`, no `img-src`). Folder access only via the session's four commands.
6. UI: kit parts and tokens through the doors (`../kit`, `../kitStart`); no new token; `ui-review` before push.

## Touch-set & Test Plan

| File                                            | Why                                 |
| ----------------------------------------------- | ----------------------------------- |
| `src/polka/screens/welcome.tsx`                 | Start replaces the stand-in         |
| `src/polka/screens/library.tsx`                 | A02–A04 routing                     |
| `src/polka/start/FirstRunScreen.tsx`            | A01–A04                             |
| `src/polka/start/StartFrame.tsx`                | root, bar, toasts                   |
| `src/polka/start/startState.ts`                 | step, focus memory, toast           |
| `src/polka/start/prints.ts`                     | the kit's prints                    |
| `src/polka/start/start.css`                     | `.po-root` fills the window         |
| `src/polka/start/sessionDouble.test-helpers.ts` | session double                      |
| `src/polka/start/prints.test.ts`                | equals kit `PRINTS`                 |
| `src/polka/start/StartFrame.test.tsx`           | toasts, busy, off rows              |
| `src/polka/start/FirstRunScreen.test.tsx`       | steps, actions, focus               |
| `src/polka/screens/library.test.tsx`            | routing                             |
| `src/polka/PolkaApp.test.tsx`                   | Start screens stubbed               |
| `e2e/polka-start-first-run.spec.ts`             | F1–F7, F9 vs kit (≤ 0.5 px) + paint |
| `e2e/polka-ui-switch.spec.ts`                   | stand-in reached on `editor`        |

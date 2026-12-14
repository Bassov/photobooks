# polka-start-first-run

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item polka-start-first-run
Status: done

## Scope

Start's first run in the new tree (P04 of design `rd-prod-w1` §5; UI ref `uikit#/feature/open-save-project` A01–A07).

- [x] `?ui=polka` on `welcome`, and the §2 states A01–A04 (`restorePending`, `permission-required`, library missing, library with no books), shows the kit's Start screen built from the session: `src/polka/screens/welcome.tsx`, `src/polka/start/FirstRunScreen.tsx`, `src/polka/start/StartFrame.tsx`, `src/polka/start/prints.ts`; `src/polka/screens/library.tsx` routes A02–A04 only (books list is P05).
- [x] Session toasts: `homeError` → toast `start-error`; storage-unavailable carries `Try again` → `tryRestore()` and stays; others 4 s.
- [x] Remote prints `03`, `11`, `08` at 640 from the sample host, equal to the kit's value; a missing print keeps its tone, no toast. **Security Review: remote pictures on the first screen.**
- **Done when:** `e2e/polka-start-first-run.spec.ts` covers Musts F1–F7 and F9 against `/uikit/#/full/open-save-project?scenario=<name>&still=1`; F8 is dropped by D8 (no interface size in the new tree).
- **Browser check:** `/?ui=polka` clean storage shows A01 with the kit's words; Tab goes "…", the yellow button, the links.

## Done

`e2e/polka-start-first-run.spec.ts` F1–F7, F9 green locally; F8 dropped by D8. Stryker NoCoverage is the sandbox (`react-aria` only in `uikit/node_modules`), deferred to a C-session.

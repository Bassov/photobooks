## Implementation

- [x] 1. `prints.ts`: the kit's three prints, equal to `uikit/src/start/demo/library.ts` `PRINTS` (`prints.test.ts`).
- [x] 2. `StartFrame` + `startState`: kit root, bar with off rows, no drop, session toasts, busy (`StartFrame.test.tsx`).
- [x] 3. `FirstRunScreen`: A01–A04 from the session, actions, `actionBusy`, focus rule (`FirstRunScreen.test.tsx`).
- [x] 4. `welcome.tsx` / `library.tsx` routing (`library.test.tsx`); `PolkaApp.test.tsx`, `polka-ui-switch.spec.ts` follow the stand-in off `welcome`.
- [x] 5. `e2e/polka-start-first-run.spec.ts`: F1–F7, F9 against the kit scenarios (F8 dropped by D8).

## Manual test scenarios

1. `/?ui=polka` on clean storage: A01 with the kit's words, three prints (tones if offline), no focus; Tab → "…" → `Choose the library folder…`.
2. Choose a folder: A02 `Books are kept in <name>`, `Change`, step 2 off.
3. 880 and 390 wide: book on top, no sideways scroll.

manual-qa (2026-12-14): problem ×3, harness: it clicks the old tree's hidden `start-session` proxy on `/` (header intercepts), never reaches `?ui=polka`. Evidence instead: `e2e/polka-start-first-run.spec.ts` F1 (1), F2 (2), F5 (3), F9 (Tab), 10/10 green locally.

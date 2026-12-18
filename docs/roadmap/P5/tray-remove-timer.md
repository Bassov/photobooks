# tray-remove-timer

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item tray-remove-timer
Status: done

## Scope

- [x] `src/polka/editor/tray/useRemove.ts` keeps the ids of its closing-up timers (`LEAVE_MS`) and clears the pending ones when the tray unmounts, so no callback runs `flushSync(setLeaving)` or reads `document` after the tray (or a unit test environment) is gone. `useRemove.test.ts` unmounts before `LEAVE_MS` and asserts no callback runs.
- Seen 2026-12-18: #1358 checks run 50347868626 failed outside the PR with an unhandled `ReferenceError: document is not defined` after `TrayHost.test.tsx` teardown.
- Every `setTimeout` / `requestAnimationFrame` under `src/polka/editor/tray/**` and the remove/leave paths (`RemoveHost.tsx`, `TrayHost.tsx`) is fixed the same way or listed in the PR body as safe with a reason.
- **Done when:** the new unit test fails on main's code and passes with the fix; `pnpm vitest run src/polka/editor/tray` green 5 times in a row with no unhandled errors; typecheck, deps, knip, lint, stryker ≥85 on touched files and `pnpm test:e2e:changed:quiet` green; the PR body lists each timer caller (fixed / safe and why).
- **Browser check:** none (no visible change: the tiles still close up in 240 ms and focus moves to the next tile).

## Done note

`useRemove` keeps the `LEAVE_MS` timer ids in a ref and clears the pending ones in an effect keyed on `busy` (tiles leaving), so unmount drops them; a removal with no tile in the tray starts no timer. The only timer in `src/polka/editor/tray/**` (non-test); `RemoveHost.tsx` / `TrayHost.tsx` start none.

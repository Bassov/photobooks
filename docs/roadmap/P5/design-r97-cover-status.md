# design-r97-cover-status

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item design-r97-cover-status
Status: done

Round 97 M290, M291 (Designer parity rd-prod-w5 p1 NOT PASS, fix in prod): on the Cover and the Endpaper screens no status line stands while a tray photo is carried, and the toasts `Photo removed from the cover` / `… from the endpaper` stand on the bar (y 740) instead of 12 px above it (kit y 690). The kit (`uikit/src/cover/**`) is the reference. D8 override: no interface size, no 125/150 % checks. D9: never raise missing Cyrillic.

## Scope

- [x] M290: while a tray photo is carried on the Cover, the status line (`pk-status`, the kit's `StatusLine` at the table's top centre, 12 px down) reads the kit's `OVER_FRONT` (`TYPE_ONLY` on a _Type only_ front); on an Endpaper screen `OVER_ENDPAPER`. It stands from the lift for as long as the carry lasts and fades out when it ends (drop, Esc, release elsewhere), as the kit's `useCarry`. Words held equal to the kit demo's by a unit parity test (the product may not import `demo/`).
- [x] M291: the editor's toasts on the Cover and the Endpaper screens stand above the bar under the table as on a spread (`ABOVE_TRAY.spread`, 76 px over the tray), for every toast there.
- [x] `e2e/polka-cover-status.spec.ts` pins M290 and M291.
- **Browser check:** `?ui=polka&fixture=painter&spreads=13` at 1440 × 900: on the Cover carry a tray photo over the front (the line at 575.5, 68, 289 × 28), Esc, carry again and drop; walk to each endpaper and carry over the sheet (569.5, 68, 301 × 28); Remove the cover's and an endpaper's photo (toast at y 690, the bar at 738 uncovered).

## Done when

- e2e at 1440 × 900 on the sample: the status line with the kit's words, rect within 0.5 px of the kit's, painted; gone after drop, Esc and a release on the tray; the toasts within 0.5 px of the kit's rect, the bar's top 38 px not covered (`elementFromPoint`). Unit tests for the words per screen. typecheck, deps, knip, lint, stryker ≥85 on touched files, `pnpm test:e2e:changed:quiet` green.

## Hard nos

- No edits to `uikit/**`, `e2e/kit-*`, `src/polka/editor/frame/status.ts`, `src/polka/editor/EditorScreen.tsx`, `src/polka/editor/frame/{TableArea,place}.ts*` (open PR #1337), `src/polka/plan/**`, `src/polka/shortcuts/**`, `knip.json`, `scripts/check-polka-tree.*`.

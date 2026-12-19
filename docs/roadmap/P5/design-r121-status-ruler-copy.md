# design-r121-status-ruler-copy

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item design-r121-status-ruler-copy
Status: done

## Scope

- [x] **M338** (Designer parity rd-prod-w3 p6): with Rulers on, every sentence on the Design table's status line stands under the top ruler, 12 px under the ruler's foot (kit `DesignDemo.tsx:792`), so it no longer covers the ruler's numbers. With Rulers off the line stays 12 px under the table's top.
- [x] **M339**: the pointer over the top or left ruler with no button down shows `Drag from a ruler to make a guide` on the status line (kit `DesignDemo.tsx:356, 802`). It goes when the pointer leaves the ruler or a press starts; any other status sentence wins over it; rulers where a guide cannot be made do not show it.
- [x] **M340**: Ctrl C on picked frames in Polka says `<b>1 frame</b> copied` / `<b>2 frames</b> copied`, whole for 2.5 s then the M334 fade. The old editor (`src/editor/**`) keeps `Copied frame` / `Copied N frames` and 2000 ms. Every Polka path that copies frames is listed in the PR body as fixed or left out with a reason.
- [x] Kept: M334 (whole ~2.5 s, `is-out` 240 ms, reduced motion none), M319, M320, M331, the standing crop / Place photo sentences.
- **Browser check:** e2e at 1440 × 900: M338 line box clear of the top ruler's numbers (`elementsFromPoint` / line top = ruler foot + 12 px; Rulers off 12 px); M339 hint on both rulers, gone on leave and on press, another sentence wins; M340 words with the bold count, last seen 2500–2800 ms.

## Done when

M338, M339 and M340 hold in e2e at 1440 × 900; the old editor still says `Copied frame` for 2000 ms in its unit test. typecheck, deps, knip, lint, stryker ≥85 on touched files, `pnpm test:e2e:changed:quiet` green.

## Hard nos

No edits to `src/polka/editor/design/slots/**`, `src/polka/editor/design/text/**`, `src/polka/editor/masters/items/**`, `e2e/polka-master-items.spec.ts`, `src/polka/plan/**`, `src/polka/cover/**`, `e2e/polka-cover-photo-paint.spec.ts`, `uikit/**`, `eslint.config.js`, `scripts/**`, `.github/**`, `quality/**`, `.claude/**`.

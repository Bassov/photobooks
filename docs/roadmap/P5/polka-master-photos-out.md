# polka-master-photos-out

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item polka-master-photos-out
Status: done

P30b (Spec `rd-prod-w4` §4, lane `masters-core`, after P30a): one op moves the masters' photo frames onto the spreads; nothing moves on any page.

## Scope

- [x] `src/core/parentSpreads.ts` `parentPhotosToSpreads(book)` (pure): every master photo frame (empty ones too) leaves the master; on each spread taking it, its copy, else the master's frame with photo and crop, becomes an own frame beneath the own frames, order kept (`keepOverridesAsOwn`'s rule); a hiding spread gets none and forgets the id. Texts, guides, grid and page numbers stay.
- [x] `templateId`: kept when `realign` leaves the spread alone with the extra frames, else dropped (reads Custom).
- [x] `src/core/ops/applyBookOp.ts` op `moveParentPhotosToSpreads`; `src/core/index.ts` export.
- [x] `src/editor/bookHistory.ts`: no undo step, clears nothing.
- [x] Tests: unit per rule; PBT pixels equal; PBT books without master photos unchanged; old op results unchanged.
- **Browser check:** N/A (engine op, no caller until P31a).

## Done when

Rules covered by tests incl. the pixels-equal property; typecheck, unit, deps, knip green; stryker-diff holds its threshold.

# craft-flag-stores-c

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item craft-flag-stores-c
Status: done

## Scope

Craft review step 7, part 3 of 3 (Owner 2026-12-13): move six more simple "flag store" modules onto the existing helper `src/editor/flagStore.ts` (`createFlagStore`, #1077). Pure restructure, kind cfix: no behaviour, UI or design change; product code only (`src/**`). The helper and its test are used, not edited; part 2's modules, `projectSession.ts` and large domain stores stay untouched.

- [ ] `filmstripWindow.ts`, `editorToolStore.ts`, `leftPanelTabStore.ts`, `editorGesture.ts`, `importProgressStore.ts`, `liveGeometry.ts` use the helper module by module, every exported name and signature kept (callers untouched); a module that is not a plain one-value flag store keeps its extra behaviour on top of the helper, or is left out with the reason in the PR
- [ ] each module keeps its notify-on-equal-value behaviour; `reset` notifies (as the helper does)
- **Browser check:** N/A (no UI change); the existing editor e2e specs are the check
- **Done when:** the six modules use the helper (or the PR names the excluded ones with a reason) and their total line count drops (before/after in the PR); all existing unit and e2e tests green with no test changed except where a test reached into a removed private; no new test pins the old shape

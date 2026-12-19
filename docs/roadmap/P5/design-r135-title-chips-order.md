# design-r135-title-chips-order

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item design-r135-title-chips-order
Status: done

## Scope

- [ ] **M355** (Designer parity rd-prod-w3 p12; follows #1410, M353, and #1408, M349): Polka Design, a text frame holding both kinds of `Title` (an old `{title}` and Insert's `{bookTitle}`, e.g. `Sea {title}{spread}{bookTitle}`). Take both chips out in one edit (Ctrl A + Delete, Ctrl A + Ctrl X, Shift ← pick), then the field's own Ctrl Z (panel field and page field): the two tags come back swapped, because `titlesAfter` fills the edited middle with `pool.pop()`. Intended: each chip brought back keeps its own tag in its own place (M349's rule).
- **Done when:** unit tests for one edit removing 2 and 3 chips of mixed kinds then undo restore each tag in its place, M353 single-chip case still holds; one check in `e2e/polka-design-text-panel.spec.ts` (Ctrl A + Delete, Ctrl Z → photo title then book title); single-chip undo, page-field undo and Insert `Title` unchanged.
- **Browser check:** e2e `polka-design-text-panel.spec.ts` (M349 test extended with the panel field's Ctrl A + Delete + Ctrl Z over both kinds).

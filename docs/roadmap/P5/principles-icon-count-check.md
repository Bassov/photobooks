# principles-icon-count-check

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item principles-icon-count-check
Status: done

## Scope

- [ ] `src/ui/Icon.test.tsx`: replace the pinned `ICON_NAMES.length` (98) and the 78-name hand list with structural checks: names unique, glyph keys equal `ICON_NAMES`, every name renders a non-empty SVG whose children match its glyph. Covers all icons; adding an icon needs no test edit.
- [ ] Audit other `ICON_NAMES` pins in `src` / `e2e`; list each as changed or kept in the PR body.
- [ ] Prove locally (not committed): drop one glyph / add a name without glyph → red.
- **Browser check:** none (unit-test only change).

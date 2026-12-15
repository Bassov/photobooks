# craft-selection-masters

Tag: feature
Milestone: P5
Title: Masters tab context joins the editor selection union
Status: done

## Scope

Craft review step 8, part c: the Masters tab context joins the editor selection union (`src/editor/editorSelection.ts`), which already holds frames, cover, endpaper, Book settings and crop mode.

## Scope

- [ ] The Masters context (left tab `masters` + picked parent in `leftPanelTabStore.ts`) becomes a union case instead of side stores; `getLeftPanelTab` / `getPickedParentId` / `subscribeLeftPanelTab` stay as views.
- [ ] Master frames selected while in Masters keep the case (`frameSelection.ts`); Book settings opened from the master's page-number hint keeps the left tab on Masters (`bookSettingsSelection.ts`).
- [ ] Behaviour change only for invalid combinations (e.g. Masters tab with a cover or endpaper still selected), each named in the PR body.
- [ ] Redundant `setCoverSelected(false)` before `setBookSettingsSelected(true)` in `MasterSection.tsx` removed.
- [ ] Unit test: the selection order matrix gains the Masters case.
- [ ] e2e: one newly impossible combination, paint-checked.
- **Browser check:** Masters tab, select a master frame, open Book settings from the page-number hint: left panel stays on Masters; back to Pages: no stale cover / endpaper selection.

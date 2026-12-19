# design-r132-template-status-undo

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item design-r132-template-status-undo
Status: done

## Scope

- [x] **M351** (Designer parity rd-prod-w2 p7, Round 132): in Polka, `Save as template` pressed again on the same arrangement puts `Already in My templates as “<name>”` on the table's status line (the kit's `pk-table-status`, `role="status"`, its fade-in), as the kit's whole-book demo does (`sheet.said`, after the pager's and a gesture's lines). It stands until the Layouts sheet closes or a new template is saved; a third press brings it in afresh. Today the sentence goes only to `editorStatus`, which Polka does not render.
- [x] **M352**: a template's `Delete` (tile menu) shows the editor toast `“<name>” deleted` with `Undo` (the Polka `say({ undo })` path); `Undo` puts the template back at its index with its name and id (`restoreSavedTemplate`, a no-op when it is there already). Callers of `deleteSavedTemplate`: the Polka sheet (fixed); the classic editor's `LayoutSection` keeps its own status-pill words (not Polka).
- Touch-set: `src/polka/editor/layouts/useSheet.ts`, `src/polka/editor/frame/TableArea.tsx`, `src/editor/savedTemplates.ts`, their unit tests, `e2e/polka-layouts-sheet.spec.ts`.
- **Browser check:** `/?ui=polka&testLibrary`, a spread, `All layouts`: Save as template, Save as template again → status line `Already in My templates as “Template 1”`; close the sheet → gone. My templates, tile `…` → Delete → toast `“Template 1” deleted` + Undo → Undo → the tile back.

## Done when

Second Save on the same arrangement: the status line painted with the sentence (role=status), gone after the sheet closes or a new save. Delete of a template: toast + `Undo` painted; Undo restores the tile at its index with its name; templates count back. Unit tests for both; e2e checks in `e2e/polka-layouts-sheet.spec.ts`; A green; `pnpm test:e2e:changed:quiet` green.

## Done note

`useSheet` keeps the sheet's `said` line (set by a Save that found its template, cleared on close/toggle and on a new template; a new id per press); `TableArea` shows it on the kit's status line when no gesture's line stands. The sheet's `remove` captures the template and index, deletes it and says `“<name>” deleted` with Undo → `restoreSavedTemplate(template, at)`. e2e `polka-layouts-sheet.spec.ts` Y10 (toast, Undo, tile back) and Y12 (status line text, role, size, paint; gone on close).

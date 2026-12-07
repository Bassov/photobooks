# rd-masters-row-keys

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-masters-row-keys
Status: done

## Scope

Redesign program stage `rd-masters`, item M4 (Owner 2026-12-05; after M3 #897, M1 #864, M2 #870, M6 #890): a master's name typed in place, the row's focus and keys, and the long name, kit only, new tree `uikit/next/` only. Design: the Studio hand-off `rd-masters` 4.1 (`47`) and the Designer spec `rd-masters` (§3 `MasterCell`, `NameInPlace`, §4.1 Rename, Keys, the long name, §5 MR05, MR10, MR11, §6 M4, §7 M4). Owner decisions D8 (no interface size), D9 and D10 (D10.11: ordinary behaviour is decided here). rd-start's in-place title field, F8 `Tooltip`, M3 `MasterMenu` and `demo/masterOps.ts` are reused; `uikit/next/src/start/**` is read only.

- [ ] `Rename` (the master's menu, or `F2` on a focused master) turns the name into a field where it stands: at least 168 × 22, radius 6, `--surface`, inset 1.5 px ink, padding 0 7, 600 12.5, its left edge 1 px left of where the name began; the whole name selected; the count gone while it is open; Enter or a press elsewhere keeps the trimmed name, Esc or an empty field leaves the old one
- [ ] The masters and `New master` are one Tab stop (roving): ← → walk, ↑ ↓ keep the column when the row has two lines, Home / End; a master is a button named `Master B, Chapter opener, used on 1 spread` (`, default for new spreads` on the default); its focus ring is 2 px ink, 4 px off, radius 3
- [ ] On a focused master Enter opens it (the master's page is M8: nothing else happens), `F2` renames, Shift F10 or the Menu key opens `MasterMenu`, Del deletes; Del on the default master deletes nothing and the status line says `Make another master the default first` for 2.5 s
- [ ] A long name is cut with an ellipsis so that the count and "…" stay whole: letter, 8, name, 8, count, at least 8, "…"; the whole name is the master's tooltip (F8 `Tooltip`) while it is cut
- [ ] Scenarios MR05 `Rename`, MR10 `Three masters, one in focus`, MR11 `Five masters, a long name` (row 385 tall at 1440, three masters a line)
- [ ] `e2e/kit-next-masters-row-keys.spec.ts`
- **Browser check:** `/uikit/next/#/full/masters-row?scenario=Five%20masters%2C%20a%20long%20name` at 1440 × 900: the row 385 tall, three masters a line, E's name cut with an ellipsis, its count and "…" whole, 8 px apart, the tooltip under the pointer reads the whole name; `Three masters, one in focus`: master C has the 2 px ring 4 px off, arrows walk, `F2` opens the field, Shift F10 opens the menu, Del on A says the sentence and deletes nothing
- **Done when:** `e2e/kit-next-masters-row-keys.spec.ts` green at 1440 × 900 (±0.5 px, colours exact): MR05 field ≥ 168 × 22, inset 1.5 px ink (its pixels painted), the count gone, Enter keeps, Esc and empty restore; MR10 ring 2 px, offset 4, arrows, Enter, `F2`, Shift F10, Del (on A: the sentence, nothing deleted); MR11 row 385, three cells a line, the long name cut, count and "…" whole, 8 px between them, tooltip = the name; every `kit-next-masters-*` spec green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` untouched

## Implementation

- [x] 1. `NameInPlace` (field 22 tall, min 168, inset 1.5 px ink) and `renameMaster`; Rename from the menu and `F2` open it, the count gone (e2e MR05 ×3)
- [x] 2. Roving focus over the masters and `New master`: arrows, Home / End, ↑ ↓ by column; cell names; ring 2 px, offset 4 (e2e MR10 ring, walk; MR11 tooltip walk)
- [x] 3. Keys on a master: Enter (`onOpen`), Shift F10 / ContextMenu (menu), Del (delete, or the sentence on the default) (e2e MR10 keys, Del)
- [x] 4. The long name cut, count and "…" whole; its tooltip while cut (e2e MR11 ×2)
- [x] 5. Scenarios MR05, MR10, MR11 and `e2e/kit-next-masters-row-keys.spec.ts`

## Manual test scenarios

1. `#/full/masters-row?scenario=Three masters, one in focus`: Tab ring on C, arrows walk, F2 renames, Shift F10 opens the menu, Del on A says the sentence.
2. `#/full/masters-row?scenario=Five masters, a long name`: E's name cut, tooltip under the pointer.

- OK 1: covered by e2e MR10 ×4 (ring painted, walk, Enter / F2 / Shift F10, Del + the sentence); agent manual-qa cannot drive the kit (kit-only PR).
- OK 2: covered by e2e MR11 ×2 (row 385, three a line, cut name, 8 px, tooltip); `pnpm uikit:qa:quick` 63/63.

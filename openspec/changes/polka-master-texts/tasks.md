## Implementation

- [x] 1. Engine: `parentPages`, `{spread}` on a master, `setTextLive` on a master (+ unit tests).
- [x] 2. `tableSpreadId`; `Typing` and `usePicks` read it; hosts look up through `editableSpread`.
- [x] 3. `textPanel.ts` (`masterPanelOf`, header) routed from `panelOf` (+ unit tests).
- [x] 4. `textRules.ts` (parts, live without photo) read by `TextPanel` (+ unit tests).
- [x] 5. `e2e/polka-master-texts.spec.ts`: E6, E7, E9 text part, live parts, click size, From photo, E10.

## Manual test scenarios

1. Master A: Text tool click → 60 × 14 mm frame typed in; type Cyrillic; select: `Text` / `Master A, left page`, Text and Frame sections; Insert `Spread` → the first taking spread's pages; drag → spreads of A follow.
   - problem (harness): `pnpm agent manual-qa` waits for the old `editor-shell`; `?ui=polka` does not mount it. Covered by `e2e/polka-master-texts.spec.ts` (Text tool, E6, live parts, E7), green locally.

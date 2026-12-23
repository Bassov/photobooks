## Implementation

- [x] 1. Classify every old spec in scope (covered / old look only / new Polka spec / Gap) for the PR body table (170 rows); the new specs it names are in commit 39bf618a.
- [x] 2. Helper `e2e/fixtures/polkaAudit.ts`: the test library's book on Polka with photos, book reads, Design and the whole book (39bf618a).
- [x] 3. Fill, delete and paste: `e2e/polka-fill-book-undo.spec.ts`, `e2e/polka-delete-photos.spec.ts`, `e2e/polka-paste-keys.spec.ts`.
- [x] 4. Moves, masters, text, keys: `e2e/polka-spread-moves.spec.ts`, `e2e/polka-master-none.spec.ts`, `e2e/polka-text-keep.spec.ts`, `e2e/polka-keys-guard.spec.ts`; crop stays with the existing `e2e/polka-crop.spec.ts` (C3, C6) and `polka-design-photo-panel` (P5), no new spec.
- [x] 5. Each new spec red against a deliberate break in `src/` (named in the PR body), green after the revert; `e2e/polka-crop.spec.ts` C3 and `e2e/polka-master-items.spec.ts` I2 broken the same way.

## Manual test scenarios

N/A (no interface change; e2e only).

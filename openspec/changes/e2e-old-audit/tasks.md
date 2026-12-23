## Implementation

- [x] 1. Classify every old spec in scope (covered / old look only / new Polka spec / Gap) for the PR body table (170 rows).
- [x] 2. Helper `e2e/fixtures/polkaAudit.ts`: the test library's book on Polka with photos, book reads, Design and the whole book.
- [x] 3. Fill, delete and paste: `polka-fill-book-undo`, `polka-delete-photos`, `polka-paste-keys`.
- [x] 4. Moves, masters, text, keys: `polka-spread-moves`, `polka-master-none`, `polka-text-keep`, `polka-keys-guard`; crop stays with the existing `polka-crop` (C3, C6) and `polka-design-photo-panel` (P5), no new spec.
- [x] 5. Each new spec red against a deliberate break in `src/` (named in the PR body), green after the revert; `polka-crop` C3 and `polka-master-items` I2 broken the same way.

## Manual test scenarios

N/A (no interface change; e2e only).

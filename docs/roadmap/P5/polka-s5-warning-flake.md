# polka-s5-warning-flake

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item polka-s5-warning-flake
Status: done

## Scope

- [ ] `e2e/polka-book-settings-print.spec.ts` S5 “Shop not in this library” read `[]` for the warning list on PRs that do not touch Book settings (#1270, run 49708496284). Find the cause (product race or test snapshot); fix the product if it shows the sheet without the warning, else make the test wait for what the user sees; never weaken the assertion. Every other non-retrying `expect(await …)` read in the spec gets the same fix.
- **Done when:** `pnpm test:e2e:quiet e2e/polka-book-settings-print.spec.ts --repeat-each=10` passes locally; the PR body names the cause, the fix and each changed assertion.
- **Browser check:** the spec itself (e2e only; no product change).

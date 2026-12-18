# main-red-master-changes

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item main-red-master-changes
Status: done

## Scope

`e2e/polka-master-changes.spec.ts:245` (I4: a row under the pointer or in focus draws its item's 1 px line) is red on main (f132e40, run 50393902267; a4f30d0, run 50370762073) and on PRs whose diff cannot cause it (#1363, #1378): the item's paint after the pointer leaves the row differs from its paint at rest. Kind cfix, lane master-changes rows.

- [x] Cause named with evidence (trace, pixel diff, offending commit if any); a product regression is fixed in the product, a test synchronisation by waiting on the real ready condition; no retry, longer timeout or skip
- [x] Other masters specs that compare row paint with `screenshot()).equals` fixed the same way or listed with the reason
- **Browser check:** none (test-only cause); the spec under load (8 workers) passes where it failed before
- **Done when:** `polka-master-changes.spec.ts` passes `--repeat-each=10` locally with CI's `--workers=1`; `pnpm check:fast` green
- **Hard nos:** no edits under `src/polka/editor/masters/items/**`, `masters/rowActions.ts*`, `uikit/**`, other items' roadmap lines

## Done

Test-only cause, no product regression: after the row hover repaints, the grid line under the item comes back with one channel 1 level off (column x=164, rgb 184 230 247 → 184 229 247, 18 px; the at-rest paint is stable for 1.5 s), and the byte compare of the clipped PNGs read that as a line. The spec now counts pixels more than 32 levels apart (the ink line moves 188 px by over 100). Reproduced 4–7/40 under `--workers=8`; after the fix 40/40 there and `--repeat-each=10 --workers=1` on the whole spec 50/50. No other masters spec compares row paint with `screenshot()).equals`.

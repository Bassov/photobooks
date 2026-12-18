# polka-tree-data

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item polka-tree-data
Status: done

## Scope

Process item P-20261218-1701-1 (cfix): the polka tree gate's door lists move to one data file, and every T1/T6 finding
names the exact entry to add or the module that blocks it.

- [ ] `scripts/polka-tree.doors.json`: one object per door `{ door, modules, allow, heldBack }` (plus the Finish door's
      `picks`, the Start door's `closed` / `extras`, the `cssDoors`); every `*_MODULES`, allow list and held-back part
      moved out of `scripts/check-polka-tree.mjs`, none dropped; rules and checks unchanged.
- [ ] T1 findings end in `; fix: add "<module>" to doors.<key>.modules in scripts/polka-tree.doors.json` (or the
      held-back entry, order, picks); T6 findings name the first blocked module and say "open it in the kit (move it
      under an allowed folder, doors.<key>.allow)" or "add to doors.<key>.heldBack with a reason".
- [ ] `scripts/check-polka-tree.test.mjs`: every assertion stays but the live Finish list copy; one data-driven test
      per door (the door file matches `modules` then `picks`; each `heldBack` part is no line, exists, says why, and
      a `T6:` reason names the module today's tree reaches first).
- [ ] `src/polka/README.md`, `docs/design.md` "Checks": "to add a door line, edit `scripts/polka-tree.doors.json`; do
      not read the script".
- Off limits: `src/**` code, `uikit/**`, `e2e/**`, `.dependency-cruiser.cjs`, `knip.json`, `.github/workflows/**`; no
  door content change.

## Done when

`pnpm -s check:polka-tree` output identical to main (`OK check-polka-tree`); gate test count ≥ main's (49);
`scripts/check-polka-tree.mjs` ≤ 650 lines; a dry run adding one module to `kitDesign.ts` gets a finding naming
`doors.design.modules` (pasted in the PR body).

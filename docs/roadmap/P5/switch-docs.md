# switch-docs

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item switch-docs
Status: done

Item SW6 (last) of the redesign program's stage `switch` (Designer Spec `switch` §3 SW6, addendum `switch-1` §6;
decisions D2, D3, D8, D9, D10). The documents describe the new kit (Polka); the old design language stays readable
as `docs/design-old.md` for the product until phase P. Documents and one test only; no kit or product code change.

## Scope

- [ ] `git mv docs/design.md docs/design-old.md`; only its first lines change: the title `(the product until phase P)`
      and one paragraph (frozen 2026-12-13, the archive `/uikit/archive/` opened from `/uikit/#/archive`, `UI ref`
      reads `uikit/archive/#/…`, old kit source at `ded35a460efe2d68322cbbcc6185c95028e1e026`).
- [ ] New `docs/design.md`, `# Polka design language`, in the Spec's section order; the token, type, component and
      screen tables written by a script from `uikit/src/styles/tokens.css`, `type.css`, `uikit/src/ui/` and
      `uikit/src/pages/index.ts`; the Principles are the Owner's standing interface rules, verbatim.
- [ ] New `scripts/design-doc.test.mjs`: every custom property of `tokens.css`, every folder of `uikit/src/ui/` and
      every screen id of the registry occurs in `docs/design.md`.
- [ ] `uikit/README.md` rewritten for the new kit, at most 120 lines; its address table names `/uikit/#/archive`.
- [ ] `AGENTS.md` design row and `.claude/rules/design.md` line 8 name `docs/design-old.md` and `/uikit/archive/`.
- **Browser check:** N/A (documents and a unit test only).

## Done when

- `scripts/design-doc.test.mjs` passes, covering every custom property, every `uikit/src/ui/` folder and every
  screen id (counts in the PR body).
- `grep -c "v0.9.3\|Theme B\|Procreate" docs/design.md` = 0.
- `git diff -M` of `docs/design-old.md` against main's `docs/design.md` touches only its first lines.
- `uikit/README.md` is at most 120 lines and names no file of the old tree.

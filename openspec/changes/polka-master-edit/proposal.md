## Proposal

Roadmap: `docs/roadmap/P5/polka-master-edit.md` (Designer Spec `rd-prod-w4` §7 P32a, Musts E1–E5, E8; UI ref kit
`parent-spreads`).

### Scope out

- A master's texts, item selection looks, E6/E7/E9/E10 (P32b); a guide pulled onto a master (P33c).
- `MASTER_INSETS` for the table's fit (`frame/TableArea.tsx` takes no insets): listed as a follow-up.

### Delta / Risk

- Wave 3's hosts take a master's id with small edits (the §9 note 3 proposal): `usePaper` paints a snapshot that is
  not in the spreads list; `gridLayout` reads a master's grid; `DesignHost` passes its id to Grid/Guides and takes
  `pages` and `onPaper`. The opener lines go into `TagHost`, `SectionHost`, `RowHost`.
- UI observables (e2e): empty = `No spread uses it yet` on a new master; happy = band, bar, panel of master A;
  interact = Name, Grid number, Page numbers switch, pager, Done / Esc / Arrange back to the opener.

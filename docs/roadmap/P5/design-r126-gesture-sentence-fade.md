# design-r126-gesture-sentence-fade

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item design-r126-gesture-sentence-fade
Status: done

## Scope

- [x] **M345** (Designer parity rd-prod-w3 p8): the sentence a gesture holds on Design's status line (the guide in hand, dropped on the page or back on its ruler: `Horizontal/Vertical guide at <b>N mm</b>…`; the turn's `Angle <b>N°</b>`; the Frame tool's `New frame W × H mm`) leaves on release with the kit's fade (`useGuides` `leave(0)`, `useTurn` / `useDraw` `fade`): `is-out` for `STATUS_OUT_MS` (240 ms), then gone; under reduced motion gone at once. A new sentence during the fade replaces it at once, whole. One helper `releaseEditorStatus()` in `src/editor/editorStatus.ts` shares the fade path of `flashEditorStatus` (M334); the Polka hooks call it on release. As the kit: a guide given back (Esc, lost pointer) fades too; a turn or a drawing given back (Esc) clears at once. The old tree keeps `setEditorStatus('')`.
- **Browser check:** e2e `polka-design-copy-draw.spec.ts` M345: for guide on the page, guide back on its ruler, turn, Frame tool at 1440 × 900 (and a guide at 880 × 768) the line stands `is-out` from the first frame after release, opacity 0.3–0.9 at 50–170 ms, none at 300 ms; Ctrl C during a turn's fade puts `1 frame copied` whole in its place at once (painted ink), never two lines; reduced motion: no line in any frame after release.

## Done when

M345 holds in e2e; M334 (flashed fade) and M343 (minus inside `<b>`) unchanged. typecheck, lint, knip, unit tests, `pnpm test:e2e:changed:quiet` green.

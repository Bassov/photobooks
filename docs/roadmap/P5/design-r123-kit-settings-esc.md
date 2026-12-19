# design-r123-kit-settings-esc

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item design-r123-kit-settings-esc
Status: done

Round 123 (Designer parity rd-prod-w7 p4 NOT PASS, M342): the kit demo's Settings ignores Esc and drops the focus
on `body` after Back. Prod is the reference: Esc closes like Back; after either the focus is on the opener's "…"
with its ring. Kit only.

## Scope

- [ ] Kit demo (`#/full/demo`, 1440 × 900), Settings: Esc with no layer open (menu, dialog, list, popover) and no
      field in hand closes Settings exactly like Back (`backFromSettings`).
- [ ] After Back or Esc the focus is on the "…" of the screen Settings was opened from (book top bar, Start's
      bar; any other opener in the walk leads back to one of the two) with its visible ring.
- [ ] Esc in an open list/menu or a focused text field keeps Settings open.
- [ ] e2e `e2e/kit-settings-esc.spec.ts`: Esc closes (1 press), focus + painted ring after Back and after Esc
      from the book top bar and from Start, Esc in a list / field keeps Settings.
- **Browser check:** `#/full/demo` at 1440 × 900, book "…" › Settings › Esc: back on the book, "…" ringed.

## Done when

M342 holds in the kit e2e at 1440 × 900 (2 of 2 openers checked); Settings' own toast, its first-frame open at
y 56, M297/M298/M311 unchanged; `uikit:build`, typecheck, lint, knip green; `pnpm test:e2e:changed:quiet` green.

## Hard nos

No `src/**` edits (prod is right), `uikit/scripts/qa.mjs`, `uikit/src/kit/pages.json`, `uikit/src/features/pages.tsx`.

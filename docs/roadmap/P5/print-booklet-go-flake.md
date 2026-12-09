# print-booklet-go-flake

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item print-booklet-go-flake
Status: done

## Scope

`e2e/print-dialog.spec.ts` 'booklet-imposition › a 14-page book prints 2-up on 4 sheets' stayed on Options after
Export PDF on main (b1e0ccc, run 48222205897). The centred Print dialog grows when the Check rows land (2 rows + the
error note), moving Export PDF ~32 px down; a Go click aimed while the block still read "Checking the book…" hit the
note. The spec's Go clicks wait for the Check block's stated ready state (`print-check` not `checking`), as
`e2e/print-perf.spec.ts` already does.

- [x] The failure reproduces with the exact step order (check held, Go box taken, check released, click → Options).
- [x] Every Export PDF click in `e2e/print-dialog.spec.ts` waits for the Check rows; `booklet-imposition` passes
      30/30 with `--repeat-each=30`; the whole spec and `src/editor/print/**` unit tests stay green.
- **Browser check:** none (test-only change; the dialog's behaviour is unchanged).

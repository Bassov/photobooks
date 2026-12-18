# main-red-print-dialog

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item main-red-print-dialog
Status: done

## Scope

- [x] cfix, lane print-dialog: `e2e/print-dialog.spec.ts:236` ("pdf-export dialog › options and done steps sit like the kit") is red on main (run 50383991278) and on PRs whose diff cannot cause it (#1363, run 50366835848). Find why the step layout assertion is not stable and fix the cause (product code or a wait on the real ready condition; never a retry, a longer timeout or a skip). Grep the other print / finish dialog specs for the same pattern and fix each.
- **Done when:** the cause is named in the PR body with the evidence (trace line, measured values); `print-dialog.spec.ts` passes `--repeat-each=10` locally with `--workers` matching CI load; `pnpm check:fast` green.
- **Browser check:** none (test synchronisation only; no product change).

## Done

The centred dialog grows by 89.28 px when the Check answers with 3 rows + the note and its top moves up 44.64 px; the spec read the title and each part with separate `boundingBox()` calls, so a late answer landed between them. Fix: one-layout `evaluate` for the tops, plus a wait for `print-check` to leave `checking` before the kit comparison.

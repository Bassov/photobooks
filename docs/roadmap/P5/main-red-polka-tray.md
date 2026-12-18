# main-red-polka-tray

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item main-red-polka-tray
Status: done

## Scope

- [ ] `e2e/polka-tray.spec.ts` T2 (:279), T6 (:449) and T8 (:507), red on main since #1367: the spec's `settled()` waits for the import only, while the making's show (its sort and flight) runs on after it; during the show the tray's row is the making's run, so the kit's `TrayFolder` is `busy` and drops `Check for new photos` (T8), and the flight ends on the whole book over a spread a tile click opened (T6). `settled()` waits for the real ready condition: no `.pk-making` and the tray's `Unplaced` switch back in its second row. No retry, longer timeout or skip.
- [ ] Sibling specs that settle on `importRunning` and drive the tray checked for the same pattern; each listed in the PR body.
- **Browser check:** `pnpm exec playwright test e2e/polka-tray.spec.ts --workers=1 --repeat-each=10` 90/90.

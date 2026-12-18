# design-r104-table-fit

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item design-r104-table-fit
Status: done

## Scope

- [x] **M310:** in Arrange the open spread of a book whose proportion is not the sample's (e.g. A5 portrait) fits the table: the kit's `OnTable` takes the spread's proportion `a` (spread width / height) by a prop (default `SPREAD_ASPECT`, the 56 × 21 sample unchanged at 1384 × 519); the place is `floor(min(W − 56, (H − 40) × a))` wide, `width / a` high, centred as now.
- [x] Prod `SpreadHost` passes the book's trim proportion (`2 × widthMm / heightMm`); every other `OnTable` / table-fit caller listed in the PR body as fixed or left out with a reason.
- [x] e2e `e2e/polka-table-fit.spec.ts`: A5 portrait spread inside the table at 1440 × 900, 1280 × 720, 1024 × 768 (±1 px, centred, nothing under bar/tray, table scrollTop 0), opened in Arrange and from the whole book; the sample still 1384 × 519.
- **Done when:** the boxes above, carry/drop on the spread still lands in its slot; typecheck, deps, knip, lint, stryker ≥85 on touched files, `pnpm test:e2e:changed:quiet` green.
- **Browser check:** A5 portrait book, Arrange at 1280 × 720: the whole spread stands above the bar, not cut.
- **Source:** Designer parity rd-prod-w6 p2 (Round 104).

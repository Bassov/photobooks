## Proposal

Roadmap: `docs/roadmap/P5/polka-hosting-machines.md` (scope / Done when; Spec `rd-prod-w7` §4 P45a, U1–U7).

### Scope out

- No UI, no caller: P45b/P45c mount the machines and the test API; the old `HostingSection` / `HostingSetup` stay unedited.
- No change to `src/publish/**` behaviour or the stored record.

### Delta / Risk

- `warn` (`RowView`): `runSetup` yields `warning` for row 6 only, when the setup token's DELETE fails (not 404) → `setupTokenLeft: true` → HS12's note. `cors-pending` is a `failed` row; a new address is `freshAddress`, not a row state. No `warn` without a kit picture: no `Studio:` gap.
- Security (credentials): the setup token lives only in `setupMachine`'s closure (the `CfApi`); the R2 secret only in `connect`'s argument. Neither enters state, a thrown message or `console` (U3 test serialises all three).

## Proposal

Roadmap: `docs/roadmap/P5/polka-kit-cover-ends-settings.md` (scope / Done when / Browser / Perf SoT). Design SoT:
`rd-prod-w5` spec §2 R1, §3 KC4 row (kit `cover/` closes by props; old names stay demo wrappers).

### Scope out

- Product slots and hosts (P36a Endpaper, P37b Book settings); no `src/polka/**` beyond door lines.
- Check script, dependency-cruiser, knip config, polka README (held by P43a).

### Delta / Risk

- No spec delta (kit-only prep). Risk: a wrapper drifts from today's markup; component tests pin the wrappers'
  markup and kit e2e specs run unedited. UI observables: empty `shops` → no shop rows; `pagesTaken` → the kit's
  "Pages taken away" line; happy path = today's demo.

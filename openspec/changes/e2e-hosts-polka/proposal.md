## Proposal

Task: e2e-hosts-polka — Shared e2e helpers open Polka (scope / Done when: roadmap item `e2e-hosts-polka`, `.cache/agent/task.md`).

### Scope out

- Converting the old-UI specs (saving, import, print, publish) to Polka: follow-up items.
- Deleting the old helper forms or the old UI (`polka-only`).
- Changing `pnpm agent manual-qa` in the rig: the PR body only names the Polka test ids.

### Delta / Risk

- Test hosts only; no product behaviour change, no spec delta (`skip_specs`).
- Hooks moved out of `App.tsx` must keep the old entry working: old specs stay green.

## Proposal

Roadmap: `docs/roadmap/P5/rd-settings-change-folder.md` (scope / Done when SoT). Spec: Designer `rd-settings` §4.3, ST05, §6 T3.

### Scope out

- `start/**`, `ui/ToastRegion` edits (used as is; a `StartQuestion` root override is a PR follow-up).
- `pages/rd-settings.ts` and a folder-changed start scenario.

### Delta / Risk

- e2e locks happy (choice, toast, `Switch back`), empty (Cancel / Esc keep Polka) and interact (focus, toast clock).
- Kit only; no security surface.

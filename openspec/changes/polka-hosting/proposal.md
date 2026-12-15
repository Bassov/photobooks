## Proposal

Roadmap: `docs/roadmap/P5/polka-hosting.md`. UI ref `uikit#/feature/settings-hosting`. `skip_specs`: no capability
contract changes.

### Scope out

- The setup way and its swap link (P45c).
- Rows that open Settings (P43c); old hosting screens.

### Delta / Risk

- e2e locks empty, happy and interact states; no page-level H/V scroll, only `.pk-set-scroll` scrolls.
- Security: the R2 secret stays in its uncontrolled input, read once at `Connect`; never in state, storage, URL,
  `aria-` or `title`.

## Proposal

Task: `polka-only` — Polka is the only interface; old specs go (SoT: `.cache/agent/task.md`).

### Scope out

- Old sources (`src/editor/`, `src/ui/`, `src/styles/`) stay for `old-interface-sources`.
- `e2e/polka-thumbs-fling.spec.ts` and the tray / `bookStore` files: lane of `polka-fling-during-import`.

### Delta / Risk

- `polka-ui-switch`'s Polka-only tests move to new `e2e/polka-root.spec.ts`, which also proves the root.
- A failing Polka perf twin or Lighthouse budget is fixed or listed under Follow-ups; no budget edit. The PR's deleted-spec table comes from the dependency PRs.

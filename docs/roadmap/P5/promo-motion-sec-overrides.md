# promo-motion-sec-overrides

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item promo-motion-sec-overrides
Status: done

## Scope

- [x] `promo/motion/package.json`: add `pnpm.overrides` (`cross-spawn: ^7.1.0`, `ws: ^8.23.0`) after `dependencies` (scripts block untouched), so the transitive deps pinned by Remotion 4.0.547 resolve past their advisories; the `Dependabot Updates` security job for `/promo/motion` fails with `security_update_not_possible` without it.
- [x] `promo/motion/pnpm-lock.yaml`: regenerated with `pnpm install --lockfile-only`; resolves cross-spawn 7.1.2 and ws 8.23.1 (no `cross-spawn@7.0.6`, no `ws@8.21.0`).
- [x] Every `pnpm-lock.yaml` in the repo checked; the root lockfile stays with the root Dependabot job (off limits here), listed in the PR body.
- **Browser check:** none — `promo/motion` is not part of the product build; evidence is `pnpm audit --prod=false` in `promo/motion` ("No known vulnerabilities found").

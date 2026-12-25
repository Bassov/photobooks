## REMOVED Requirements

### Requirement: The present tree loads without a long task

**Reason**: `/` mounts Polka only; the present tree, its sliced loader (`src/oldTree.ts`) and `e2e/gl-faces-probe.spec.ts` are gone (`polka-only`).

**Migration**: none. Polka's first load is measured by Lighthouse at `/` and by the Polka frame-budget gates.

## ADDED Requirements

### Requirement: The present tree loads without a long task

Loading the present (non-Polka) interface tree from `/` SHALL evaluate its modules in slices, each in its own task, so that no task attributed to the tree's chunks exceeds 50 ms on a local production build; the tree's stylesheet SHALL keep the rule order of a single import.

#### Scenario: Boot to the welcome screen has no tree long task

- **WHEN** `/` is opened on a production build and the present tree mounts
- **THEN** no long task over 50 ms is attributed to the tree's chunks, and `e2e/gl-faces-probe.spec.ts` sees no long task over 50 ms

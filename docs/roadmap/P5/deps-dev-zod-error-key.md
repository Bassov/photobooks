# deps-dev-zod-error-key

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item deps-dev-zod-error-key
Status: done

## Scope

- [x] Land Dependabot #750 (dev group, 13 updates) in its own PR: merge the Dependabot branch, keep its lockfile (plus main's lucide-react bump).
- [x] typescript-eslint 8.74 `no-deprecated` flags zod 4's deprecated `message` param: rename it to `error` (same string) in every zod param object (`src/core/print/profileSchema.ts`, 5 places). Issue objects passed to `ctx.addIssue` stay as they are.
- [x] No `eslint-disable`, no rule or config change, no behaviour change (error strings unchanged; `profileSchema.pbt.test.ts` pins them).
- **Browser check:** none (dev tooling + schema param key only; no UI change).

# demo-walk-blank

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item demo-walk-blank
Status: done

## Scope

- [ ] The walk of every `#/demo` control (`e2e/kit-next-demo-walk-every-control.spec.ts`, `e2e/fixtures/demoWalk.ts`, #1021) counted "the page changed" as alive, so a control that blanks the demo (Contact sheet, React #185) passed (Owner review 2026-12-10, Addendum 2). The walk now fails a control after which the place has no content (empty root / no place body) or the page logged a console error / pageerror; the failure names the place and the control. Controls the stricter walk finds broken are listed in the PR body (place, control, error); one- or two-line fixes go into `uikit/next/src/**`, the rest are left to the orchestrator. Walk runtime grows < 10 %.
- **Browser check:** a new e2e spec drives the detector on an injected blank: a page that empties its root after a click and one that logs `console.error` both fail with the place and control named; a healthy page passes. The walk spec passes on main after demo-layouts-fix.

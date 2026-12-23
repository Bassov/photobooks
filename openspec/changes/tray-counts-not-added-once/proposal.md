## Proposal

Task: tray-counts-not-added-once. SoT: `.cache/agent/task.md`.

### Scope out

- How a file is read, kept or dropped (#1452, #1083): unchanged.
- The toast words and `<k> not added`: unchanged.

### Delta / Risk

- T2 needs it: a late HEIC failure now reaches `onError`; the placeholder stays.
- Observable: "2 not added", both named with reasons, "The other 5 are in the tray." (T2, `polka-import-errors.spec.ts:93`).

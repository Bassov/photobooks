## Proposal

Task: read-leaves-the-editor-free — Clicks and scrolling stay quick while thousands of photos are read (scope / Done when / Browser / Perf SoT: `.cache/agent/task.md`).

### Scope out

- No kit (`uikit/`) change: React Aria's collection rebuild per tray commit stays as it is.
- `src/editor/photoRootSession.ts` and the check's limits, steps, throttle and files stay as they are.

### Delta / Risk

- Touch-set beyond the task's files: `useTrayRun.ts`, `useRemove.ts` (tray) and a new `src/polka/editor/state/useCalm.ts`. They are the tray's own inputs to the read.
- Risk: the editor hears of a read's portions up to 500 ms late. Autosave still waits for the read's end, as on main. UI: the tray fills while scrolling only inside the strip.

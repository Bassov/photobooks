## Proposal

Task: editor-opens-at-first-photo — The editor opens at once after a folder is chosen (SoT: `.cache/agent/task.md`).

### Scope out

- The read itself and how the tray draws (`importPhotos`, `photoRootSession`, `TrayHost`, kit `Tray/**`): the tray's "so far" wording is a kit helper, wired later.
- Rescan / reload walks stay full walks.

### Delta / Risk

- e2e: empty (no-photo folder → no-photos screen, no book), happy (editor before the walk ends, count only rises), interact (Start's looking line while nothing is found). No page scroll change.
- Security: no new permission; same handle, worker `postMessage` of `File` entries only; access withdrawn mid-walk → `Could not read photo folder`, mark kept.

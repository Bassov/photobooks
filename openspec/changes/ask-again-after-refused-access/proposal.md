## Proposal

Task: ask-again-after-refused-access (SoT: `.cache/agent/task.md`).

### Scope out

- Old editor tree (polka-only lane): gets the kept phase, no new words.
- `bookFromFolder.ts` (live neighbour): the tray asks Chrome before calling it.

### Delta / Risk

- A refused photo-folder re-grant keeps the folder withheld, not missing (editor-shell spec change); the tray notice gains a `refused` kind. e2e: refused notice, kept Allow button, no "missing", re-ask.
- Security: no new permission; only a user press calls `requestPermission({mode:'read'})`.

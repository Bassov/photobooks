## Proposal

Task: folder-change-keeps-the-photo — Change photo folder never swaps a placed photo for another file of the same name (scope / Done when / Browser: `.cache/agent/task.md`).

### Scope out

- Content-hash comparison: assets no longer record `contentHash`; size + date is the identity a read has.
- Relink (`src/assets/match.ts`) and clipboard paste pairing: they already check size/date or root.

### Delta / Risk

- Data: a copy of the folder whose dates changed is a new set of photos (the placed ones read "missing" once the old folder is gone), never a silent swap.

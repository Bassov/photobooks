## Proposal

Task: folder-change-keeps-the-photo — Change photo folder never swaps a placed photo for another file of the same name (scope / Done when / Browser: `.cache/agent/task.md`).

### Scope in (observable)

- Another file at a placed photo's path: a tray tile of its own; page and PDF show the first photo, or report it missing after a reload.
- The same files elsewhere (size and date): every placed photo keeps its id, none missing after a reload.

### Scope out

- Content-hash comparison: assets no longer record `contentHash`; size + date is the identity a read has.
- Relink (`src/assets/match.ts`) and clipboard paste pairing: they already check size/date or root.

### Delta / Risk

- Data: a copy whose dates changed is a new set of photos (placed ones read missing once the old folder is gone), never a silent swap.
- Accepted: two different files of equal size and date pair; an old row with neither folder nor size/date still pairs by path (nothing else identifies it; the rescan's unrooted pass needs it).

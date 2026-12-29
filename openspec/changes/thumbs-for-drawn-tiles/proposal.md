## Proposal

Task: thumbs-for-drawn-tiles — Only the tiles in view ask for pictures; damaged files are still named (scope / Done when / Browser / Perf SoT: `.cache/agent/task.md`; name and Done when go to the PR body).

### Scope out

- Thumb URLs on demand and the hot cache's memory (`src/editor/thumbCache.ts`, next item thumb-urls-on-demand).
- Relink (`src/editor/relink/*`), the folder read (`bookFromFolder.ts`, `src/assets/**`).

### Delta / Risk

- A HEIC whose 32-byte head is a HEIC `ftyp` box is named at import and gets no decode (Chromium opens no HEIC); its tile stays.
- The tray's warm lane hands a failed decode to its import (named not added; a non-HEIC leaves the tray), since no tile asks for far photos. Risk: a file the lane cannot read leaves the tray in idle time.

## Proposal

Task: big-folder-slow-computer — A folder of 8,333 photos leaves no main-thread task over 100 ms (200 ms on a slow computer) (scope / Done when / Perf SoT: `.cache/agent/task.md`).

### Scope out

- Kit tray (`uikit/src/frame/Tray/*`): layout reuse measured neutral, not shipped.
- React Aria's O(n) `aria-rowindex` per drawn row (dependency; no patching).

### Delta / Risk

- Scan worker portions carry the walked `File`s; the page no longer resolves each path again on the main thread.
- The read's snapshot beat goes from 250 ms to 1 s; the tray keeper re-reads a photo only when its session meta changed.

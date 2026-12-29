## Proposal

Task: tray-derives-changed-photos — One landed photo costs the tray one photo's work, not the whole list (scope / Done when / Browser / Perf SoT: `.cache/agent/task.md`). skip_specs: true (perf of a specified behavior; no contract change).

### Scope out

- Which thumbs are asked for (thumbs-for-drawn-tiles): the tray still asks every gallery thumb.
- Sparser store updates or a deferred list during the read (the trap: an empty tray until the read ends).

### Delta / Risk

- The allocation sample also names the relink problem revision and auto-detect key (made anew per emit / per attached file); they are fixed at their source in `src/editor/relink/` with identical outputs.
- Risk: a kept entry going stale; guarded by asset-record identity + the same source, else re-read per field.

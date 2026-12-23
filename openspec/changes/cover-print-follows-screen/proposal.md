## Proposal

Task: cover-print-follows-screen (SoT: `.cache/agent/task.md`).

### Scope out

- Reader cover and published picture: the shelf entry carries no crop (Start's summary does); Follow-ups.
- Spine and endpapers: the cover PDF paints no photo there.
- Old `src/render/CoverView.tsx` keeps its own anchor inline.

### Delta / Risk

- No spec delta (bug fix). Uncropped covers print at the screen's 50 % anchor, not the old 45 %.

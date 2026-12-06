## Proposal

Roadmap: `docs/roadmap/P5/rd-frame-menu-narrow.md` (scope / Done when / Browser). UI ref: hand-off `rd-frame` 4.4–4.5; spec `rd-frame` §4.4–§6 R3.

### Scope out

- Shortcuts sheet (R4; its row a stand-in), Settings (`rd-settings`), Preview layer (R9).
- `EditorFrame`, `FrameDemo`, `ui/**`, `pages/rd-frame.ts` untouched.

### Delta / Risk

- Observables: roadmap Done when; empty N/A (the menu always has rows).
- No page-level H/V scroll; a tall menu scrolls only inside its own popover (F8).

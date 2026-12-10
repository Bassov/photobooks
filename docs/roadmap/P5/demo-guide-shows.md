# demo-guide-shows

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item demo-guide-shows
Status: done

## Scope

In the new kit's `#/demo` › Design a guide can be made and is seen (Designer Spec demo-behaviour B5, §3.4).

- [ ] A guide pulled out of a ruler with Guides off turns Guides on at the first move of the pull; the switch is not part of the `Add guide` step (`design/demo/useGuides.ts`, `design/demo/DesignDemo.tsx`).
- [ ] With the pointer over a ruler and no button down, the status line reads `Drag from a ruler to make a guide`; it goes when the pointer leaves or a press starts, and it is the last link of the status chain so any other sentence wins.
- [ ] New `e2e/kit-next-demo-fix-guides.spec.ts` (< 250 lines) at 1440×900: Rulers on (button), Guides off, pull from the top ruler → Guides reads on and a `.pk-guide` line is painted (pixels of a clipped screenshot); ruler hover sentence shows, goes on leave, and a selected frame's sentence wins over it.
- **Browser check:** `#/demo` › Design, Rulers on, Guides off, drag down from the top ruler: the guide line shows while carried and Guides turns on; hover a ruler and read the status line.

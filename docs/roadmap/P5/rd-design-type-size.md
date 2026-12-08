# rd-design-type-size

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-design-type-size
Status: done

## Scope

- [ ] D26 of `rd-design` (Designer spec `rd-design-2` 1.2, 1.3; fixes M241, kit only, `uikit/next/`): a text frame with
      the caret in keeps its handles and they size it. Hit order while typing: a handle's 15 × 15 hit (sizes), then the
      typed-in frame's box and its 2 px line (`cursor: text`, a press neither moves it nor ends typing), then the rest (a
      press ends typing). No turn place while typing; same order with the Frame or Text tool held.
- [ ] A handle pulled while typing goes to `useDrag.grab({ handle })`: caret and focus stay, one Undo step `Size frame`
      restores the size only; Esc while held gives the size back and keeps typing; keys type nothing while held.
- [ ] Callers: `DesignDemo.tsx` and `MasterSurface.tsx`.
- **Done when:** `e2e/kit-next-design-type-size.spec.ts` pins Spec §3 D26 at 1440 × 900 (TX01 E 40 → 452.65 × 139,
  W 129.4, Ctrl Z → W 118; Esc while held; cursors; tool held; TX02 SE 40, 30 → W 88.4 H 93.1; `parent-spreads` Item
  selected, Enter, E 30 → +30 px, W 88.2: the head is 79.64 mm, Spec §3's 88.1 adds to the rounded 79.6).
- **Browser check:** `text-frames` Typing: drag the E handle, type a key, Ctrl Z; `parent-spreads` Item selected, Enter,
  drag E.

## Implementation

- [ ] 1. `DesignTable`: `typing` prop, `data-typing-on`, handle and typed-in frame tested first in `down`.
- [ ] 2. `DesignSurface`: `data-typing` on the typed-in frame; CSS `cursor: text`, `::after` 2 px out, crosshair rule
      exceptions.
- [ ] 3. `useTyping({ held })`: keys ignored while a handle is held.
- [ ] 4. `DesignDemo` and `MasterSurface`: handle-only `onGrab` while typing, `typing` and `held` passed.
- [ ] 5. `e2e/kit-next-design-type-size.spec.ts`: Spec §3 D26 rows.

## Manual test scenarios

1. `text-frames` Typing: drag the E handle 40 px right; the box widens, the caret stays; type `Z`; Ctrl Z restores W.
2. `parent-spreads` Item selected, Enter, drag E 30 px: W grows, the caret stays.

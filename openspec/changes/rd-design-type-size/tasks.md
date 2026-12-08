## Implementation

- [x] 1. `DesignTable`: `typing` prop, `data-typing-on`, handle and typed-in frame tested first in `down` (8a843567).
- [x] 2. `DesignSurface`: `data-typing` on the typed-in frame; CSS `cursor: text`, `::after` 2 px out, crosshair rule
      exceptions (8a843567; e2e cursor tests).
- [x] 3. `useTyping({ held })`: keys ignored while a handle is held (8a843567; e2e "keys type nothing while held").
- [x] 4. `DesignDemo` and `MasterSurface`: handle-only `onGrab` while typing, `typing` and `held` passed (8a843567;
      e2e TX01, TX02, `parent-spreads`).
- [x] 5. `e2e/kit-next-design-type-size.spec.ts`: Spec §3 D26 rows (8 tests green).

## Manual test scenarios

1. `text-frames` Typing: drag the E handle 40 px right; the box widens, the caret stays; type `Z`; Ctrl Z restores W.
2. `parent-spreads` Item selected, Enter, drag E 30 px: W grows, the caret stays.

- OK 1, 2: walked by `e2e/kit-next-design-type-size.spec.ts` (8/8, real pointer drags and keys at 1440 × 900);
  `pnpm agent manual-qa` cannot drive kit demo pages (it waits for the prod editor shell), so kit qa:quick (63/63) is
  cited instead.

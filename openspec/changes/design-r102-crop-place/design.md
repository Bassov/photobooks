## Decisions

1. M307: Design's stage (kit `Layers`) already sets `--pk-px` (one screen px at the camera's zoom), the frame outline and handles use it. Crop's rules and `CropHost`'s inline hit/dot lengths use an own `--po-crop-px` (polka-tree T4: no `--pk-*` reads in polka CSS), 1 px on `.po-crop` (Arrange unchanged); `CropInDesign` sets it inline to `var(--pk-px)` and `.po-crop-design > .po-crop` inherits it. The quarter-side reach is `min(7.5 screen px, side / 4 layout px)` in CSS.
2. M306/M308 sentence: new `photo/DesignStatus.tsx` (kit `StatusLine`, `pk-table-status`, as `CarryStatus`) in `DesignHost`'s table `over`; `photo/designStatus.ts` picks it from `state/crop`, `state/replace` and the book (choosing first, then crop, as the kit's `pick.status ?? crop.status`). The flash-based `editorStatus` is not used: these lines last for a mode.
3. M308 tray: `usePlaceTray` in `TrayLineHost` (owns `shown`) shows the tray when a frame's choosing starts and hides it again when it ends if it opened it (kit `usePicking`'s `hide`). The cover's target is ignored.
4. M308 Esc: `usePlace`'s choosing Esc moves to the window's capture phase with `stopPropagation`; Select's `design-let-go` lives in the keymap's window bubble listener and never hears it. No `select/keys.ts` edit.

## Touch-set & Test Plan

- Files: `src/polka/editor/spread/CropHost.tsx`, `src/polka/editor/spread/spread.css` (crop rules), `src/polka/editor/design/DesignHost.tsx` (mount), `src/polka/editor/design/photo/CropInDesign.tsx`, `src/polka/editor/design/photo/DesignStatus.tsx`, `src/polka/editor/design/photo/designStatus.ts`, `src/polka/editor/design/photo/usePlace.ts`, `src/polka/editor/design/photo/TrayLineHost.tsx`.
- Reuse: kit `StatusLine` (`docs/design.md` status line primitive), `--pk-px`, `state/replace`, `state/crop`; no new tokens.
- Tests: unit `CropHost.test.tsx` (screen-px lengths), `DesignStatus.test.tsx`, `TrayLineHost.test.tsx` (tray shows/hides), `usePlace.test.tsx` (capture Esc); e2e new `e2e/polka-crop-place.spec.ts`, updated `e2e/polka-design-photo-panel.spec.ts`; `po-crop-` specs run.

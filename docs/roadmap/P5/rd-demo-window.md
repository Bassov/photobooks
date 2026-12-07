# rd-demo-window

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-demo-window
Status: done

## Scope

Redesign program stage `rd-demo`, item X4 (after X3 `rd-demo-page`): the product's window on `#/demo` of the new
kit, kit only, new tree `uikit/next/` only. Design: the Designer spec `rd-demo` 4.3 "The window" (both Designer
decisions), 6 X4 and the X13 equality rule, 8 (popovers inside `contain: layout`); `rd-demo-1` adds nothing about
the window. Owner decisions D8 (no interface size), D9, D10.11. Not here: the joins of the other stages (X6–X11),
the sweep of every place at four widths (X13, which reuses this item's compare helper).

- [ ] `.pk-demo-win` box around `Product` (`position: relative; overflow: hidden; contain: layout paint;
container: pk-win / size; --pk-win-h: calc(100vh - 36px)`, `data-pk-win`), `:root { --pk-win-h: 100vh }` in
      `styles/base.css`, `UNSAFE_PortalProvider getContainer={() => win}` around the product: nothing of the product
      (dialogs, popovers, menus, toasts, carried things) lies over the strip
- [ ] By the window, not the browser: `Tray.css` height `clamp(56px, calc(var(--pk-win-h) * 0.071), 104px)`;
      `Tray.tsx` and `frame/demo/toasts.ts` read the closest `[data-pk-win]` height via new `kit/win.ts`
      `winBox(el)` (that box, or the viewport when there is none)
- [ ] `book/Carried` and `design/FrameMenu` (with their pointer math in `useCarry.ts`, `useSpreadCarry.ts`,
      `useMenu.ts`) subtract `winBox().left/top` from pointer coordinates; with no `[data-pk-win]` every stage demo
      behaves and measures as today
- **Browser check:** `/uikit/next/#/demo`, pick Spread: carry a photo from the tray and drop it; pick Design: open
  the frame menu; open a modal question (the strip is out of reach while it is open); open the Finish sheet and
  pick another place from the strip.
- **Done when:** new `e2e/kit-next-demo-window.spec.ts` green: at 1440 × 900 and 1024 × 768 the places with the
  Tray, a toast, a carried photo, the frame menu and a modal Dialog have key rects under the strip equal to the same
  screen in `#/full/<id>` at W × (H − 36), ±0.5 px (a reusable compare helper for X13); `elementFromPoint` along
  y = 18 with each of those overlays open hits the strip; a modal Dialog open → the strip is out of reach, the
  Finish sheet → the strip still works; no console error; `kit/win.ts` unit-tested; `e2e/kit-next-frame-*`,
  `kit-next-book-carry*`, `kit-next-design-menu*`, `kit-next-demo-*` stay green unchanged.

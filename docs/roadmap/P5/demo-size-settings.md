# demo-size-settings

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item demo-size-settings
Status: done

## Scope

- [x] Owner 2026-12-10 (demo review, code-read line 48, "Other controls" item 1; kit only, `uikit/next/`): in
      `#/demo` the top bar's size button does nothing, because `frame/SizeButton` opens Book settings only under a
      `SizePopoverContext` and the demo gives none. The product's window (`demo/Product.tsx`) provides one built from
      the session (`demo/sizePopover.tsx`): `cover/BookSettings` on the open book's W × H and pages, at every place
      that shows the top bar (whole book, a spread in Arrange, Design, Cover, Masters). A size change goes to the open
      book's `size`; the rest of the settings are kept in the session (`bookSettings`, dropped by a jump). The button
      reads the context's size, since the frames under it were started from the session before the change.
- **Browser check:** new `e2e/kit-next-demo-fix-size-settings.spec.ts` at 1440×900: in `#/demo` on Whole book, Spread,
  Design, Cover and Masters a click on the size button opens Book settings (painted on top, W × H 280 × 210), Esc
  closes it and the focus is back on the button; A4 picked in it makes the button read `29.7 × 21 cm`, also in
  Design opened afterwards.

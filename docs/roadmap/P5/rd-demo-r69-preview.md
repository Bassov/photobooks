# rd-demo-r69-preview

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item rd-demo-r69-preview
Status: done

## Scope

Round 69 of the redesign program stage `rd-demo` (Designer parity 2026-12-08, review M225, tracker M228). Kit only, new tree (`uikit/next/`).

- [ ] M228: Preview in `#/demo` is the book's Preview. `Preview` from the Whole book or from a spread shows the rd-shelf `PreviewBook` of the session's book (pages 1296 wide with the strip under them) instead of the flat `.pk-spread` `PreviewSpread` in `uikit/next/src/book/demo/BookDemo.tsx`; `Open the book` opens that book in the reader, wired the way `frame/demo/FrameDemo.tsx` does it, and closing the reader returns to Preview. The shelf components are reused, not copied. Every Preview entry point of the demo is listed in the PR body as fixed or left out with why. Photo resolution (160 px tiles, M229) is out of scope.
- **Done when:** new `e2e/kit-next-demo-r69-preview.spec.ts` at 1440×900: in `#/demo`, Preview from the Whole book and from a spread shows the PreviewBook (pages 1296 wide ±1, its strip present, no `.pk-spread` flat preview left); `Open the book` opens the reader (reader root visible, paint check on the page area) and closing returns to Preview; changed demo specs green.
- **Browser check:** `#/demo` at 1440×900: Whole book → Preview, spread → Preview, Open the book, close the reader.
- **UI kit:** `uikit/next/src/book/demo/BookDemo.tsx` reuses `uikit/next/src/shelf/` PreviewBook + reader.

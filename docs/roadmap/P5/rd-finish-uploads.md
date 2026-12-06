# rd-finish-uploads

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-finish-uploads
Status: done

## Scope

Redesign program stage `rd-finish`, item N6 (Owner 2026-12-05): Publish online and Save website to a folder in every state in the new kit, kit only, new tree `uikit/next/` only. Design: the Studio hand-off `rd-finish` 4.4, 4.6, 4.7 and the Designer spec `rd-finish` (§3 `CopyLine` and the row cards, §4.4, §5 in-app-publish and static-export, FS06, §6 N6, §7 N6). Owner decisions D8 (no interface size), D9 and D10 (D10.8 one scheme; D10.11 ordinary behaviour). The Finish button, toasts and hidden runs are N7 (`rd-finish-button`), not here.

- [ ] `uikit/next/src/finish/CopyLine/` (34 tall, radius `--r-ctl`, 1 px `--edge` inset, padding 0 12, gap 10, 13 / 400, text cut with an ellipsis and its tooltip the whole text, the link at the right 12.5 / 500; `Copy link` / `Copy` copies and reads `Copied` for 2000 ms, the link box keeps the longer word's width so nothing shifts)
- [ ] The Publish and website cards' state machines `rest → run → done | fail` in `finish/demo/state.ts` and the kit's clock (Publish 10 s: `Preparing web images` to 30 %, `Uploading changed files` to 90 %, `Finishing`; website 8 s: `Preparing photos` to 30 %, `Rendering pages` to 80 %, `Writing files`); the turns: while one runs the other's button is a disabled command (`aria-disabled`, in the Tab order) with the tooltip `Publishing waits until the website is saved` / `Saving the website waits until the book is published`
- [ ] The result is shown once: closing the sheet after a result returns the card to rest; Publish at rest then says `“Oahu, February 2026” is at photos.example.com. …`; the website card keeps its folder; `Choose folder…` / `Change folder…` put `Sites/dist`; `Connect hosting` and `Open Hosting settings` close the sheet and set `data-shown="settings:hosting"`
- [ ] Scenarios IP01, IP03–IP08, SE02–SE07, FS06 (two runs: PDF 46 %, Publish 64 %, the website waits); `e2e/kit-next-finish-uploads.spec.ts`
- **Browser check:** `/uikit/next/#/full/in-app-publish?scenario=Publishing` at 1440 × 900: the Publish card 136.14 tall, `Uploading changed files`, `64 %`, `Publishing…` busy; it runs on to `Published` (163.13, the address in a CopyLine, `Open site`); `Copy link` reads `Copied` for 2 s without moving the text
- **Done when:** `e2e/kit-next-finish-uploads.spec.ts` green: IP01–IP08, SE01–SE07 heights and button widths, the turns and both tooltips, `Copied` 2000 ms with no shift, the result shown once; numbers from `measure.json`, sizes ≤ 0.5 px; timing by `page.clock`; one paint check that the published card shows its CopyLine; `e2e/kit-next-finish-*.spec.ts` and `e2e/kit-next-pages.spec.ts` green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` untouched

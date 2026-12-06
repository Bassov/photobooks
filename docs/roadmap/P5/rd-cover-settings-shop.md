# rd-cover-settings-shop

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-cover-settings-shop
Status: done

## Scope

Redesign program stage `rd-cover`, item C14 (Owner 2026-12-05): Book settings' print shop in the new kit, kit only, new tree `uikit/next/` only. Design: the Studio hand-off `rd-cover` (4.7 _Print shop that the book does not fit_, _Lists_; `12b`; `36` figures 5 and 6; kit.css `.k-warn.is-lines`, `.k-menu.is-measures`, `.k-mh`) and the Designer spec `rd-cover` (§3 `ShopList`, `WarnBlock`; §4.7; §5 BS02, BS08–BS10; §6 C14; §7 C14). Owner decisions D8 (no interface size), D9, D10. After C11, C2 `shops.ts`, F13 `Select`. Pages stay for C13.

- [x] `cover/ShopList/`: the `Print shop` select's list 232 wide: heading `Built in`, Generic, Lulu Photo book, Saal Digital Photo Book, heading `Your own`, Generic copy (headings 26 tall, 11.5 / 500 `--ink-3`); the tick on the book's shop
- [x] the shop's line (`Bleed 3.175 mm, safe 12.7 mm`) and the Pages hint (`24–240, in twos`) follow the picked shop; picking a shop takes its bleed
- [x] `WarnBlock` under the line, one per thing the book does not fit, in the order page width, page height, bleed, fewest pages, most pages, 6 px apart, the hand-off's six sentences (first 600, the rest 400); a shop not in this library: its warning alone and no shop chosen; they follow the book at once and block nothing; `Cover material` (Printed, Linen, Leatherette) and `Lamination` (Matte, Gloss, Soft touch) change nothing else
- [x] scenarios BS02 `A shop the book does not fit`, BS08 `Two warnings`, BS09 `Print shop list`, BS10 `Shop not in this library` (`cover/scenarios/book-settings/02-shop.ts`); BS11's warnings come from its book
- [x] `e2e/kit-next-cover-settings-shop.spec.ts`
- **Browser check:** `/uikit/next/#/full/book-settings?scenario=A%20shop%20the%20book%20does%20not%20fit` at 1440 × 900: the popover 348 × 734 at (276, 51), `24–240, in twos`, `Bleed 3.175 mm, safe 12.7 mm`, one warning 316 × 51 at (292, 648); `+` twice: the warning goes, 677 tall; `?scenario=Print%20shop%20list`: the list 232 × 176 at (404, 612), the tick on Lulu; `?scenario=Shop%20not%20in%20this%20library`: the one warning, no tick in the list
- **Done when:** `e2e/kit-next-cover-settings-shop.spec.ts` green (every §6 C14 point reachable in the kit and BS02, BS08–BS10 with spec numbers ±0.5 px; one paint check that `WarnBlock` shows); `kit-next-cover-*.spec.ts` and `kit-next-frame-*.spec.ts` green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` untouched

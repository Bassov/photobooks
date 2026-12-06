# rd-start-unsupported

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-start-unsupported
Status: done

## Scope

Redesign program stage `rd-start`, item S9 (Owner 2026-12-05): "The browser cannot run Polka" in the new kit, kit only, new tree `uikit/next/` only. Design: the Studio hand-off `rd-start` 4.5 (its table of three texts) and the Designer spec `rd-start` (§1 "The browser screen", §2, §3 row `Actions`, `WaysOut`, `SmallLine`, `Address`, §4.3 the browser screen's narrow rules, §4.4, §5 page `unsupported-browser`, §6 S9, §7 S9). Owner decisions D8 (one interface size), D9, D10 (D10.5, D10.11). Uses S1's `StartScreen`, `StartBar menu={false}`, `FirstRun`, `Steps one` read-only.

- [ ] `uikit/next/src/start/`: `UnsupportedScreen` (`reason` other / no-api / phone, `browser`, `onReload`, `shareUrl`) with `UnsupportedScreen/texts.ts` (the hand-off's table as one data file), `Actions` (40 tall, gap 8, 14 under; `Get Chrome` a link with the button's look and the `out` arrow, `Copy link` that copies and reads `Link copied` with the tick for 1.8 s through `role="status"`, keeping the wider word's width), `WaysOut`, `SmallLine`, `Address`; under 1000 lines to 60ch, under 760 buttons 44 tall, full width, one under another
- [ ] the `out` icon in `ui/Icon/icons.ts` (Studio `I3.out`, added only)
- [ ] scenarios C01–C07 as files `start/scenarios/unsupported-browser/<nn>-<name>.tsx`; the `unsupported-browser` block of `pages/rd-start.ts` built, with its demo and notes
- [ ] `e2e/kit-next-start-unsupported.spec.ts`; the index's not-built pin 16 → 15 (made a real count; its title's old "22" was stale)
- **Browser check:** `/uikit/next/#/full/unsupported-browser?scenario=Another%20browser` at 1440 × 900: `Get Chrome` 140 × 40 at 792.8, 409.19, `Copy link` at 940.8; `Folder access off`: three rows 414 wide from y 321.22; `Phone, 390 wide`: one 44-tall button as wide as the column
- **Done when:** `e2e/kit-next-start-unsupported.spec.ts` green: C01–C04 texts equal `texts.ts` and the hand-off table; the boxes of spec 4.4 / `out/measure.txt`; links' addresses, `target`, `rel`; `Copy link` → clipboard, `Link copied` 1.8 s with no width change; no "…" in the bar; C05–C07: buttons 44 tall full width under 760, lines ≤ 60ch, no sideways scroll, an address never breaks; sizes ≤ 0.5 px, colours exact, visibility checked once by paint; `e2e/kit-next-index.spec.ts` not-built pin moved by this page only; existing `e2e/kit-next-*.spec.ts` green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` untouched

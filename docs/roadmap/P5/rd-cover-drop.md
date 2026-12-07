# rd-cover-drop

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item rd-cover-drop
Status: done

## Scope

Redesign program stage `rd-cover`, item C8 (Owner 2026-12-05): the cover's front as a drop target for a photo carried from the tray, on the Cover screen of the new kit; kit only, new tree `uikit/next/` only. Design: the Studio hand-offs `rd-cover` (4.2, 4.3), `rd-cover-2` and the Designer specs `rd-cover` (§3 "Front as a target", 4.2, §5 CV08, §6 C8, §7 C8) and `rd-cover-2` (§3 the carry outline on a dark cover, §6 C8's line, §7). Owner decisions D8 (no interface size), D9 (no Cyrillic in the new faces), D10. After C4, B5 carry, B6 the cover target, R7 `StatusLine`.

- [ ] the Cover screen carries a tray photo (rd-book's carry): the front under the pointer takes the outline 3 px `--yellow`, 3 px away; never the back or the spine; the same outline on the near-black book
- [ ] the status line while a photo is carried on the Cover screen: `Drop on the front to make it the cover’s photo`; dropped on the front, it is the cover's photo (C7's `Replace` path, one step of the top bar's Undo)
- [ ] _Type only_: the front is no target (no outline), the status line says `Type only has no photo. Pick another design to add one`, and a drop goes back to the tray in 240 ms
- [ ] scenario CV08 `Photo carried to the front`
- [ ] `e2e/kit-next-cover-drop.spec.ts`
- **Browser check:** `/uikit/next/#/full/cover-editor?scenario=Photo%20carried%20to%20the%20front` at 1440 × 900: the front has the yellow outline and the status line its sentence; a click drops the photo on the front; pick _Type only_, carry a tray photo over the front: no outline, the Type only sentence, the photo flies back
- **Done when:** `e2e/kit-next-cover-drop.spec.ts` green with the Spec's numbers (±0.5 px) for every C8 check line (rd-cover §6, rd-cover-2 §6) and one paint check (clipped screenshot pixels) that the yellow outline shows around the front only and the dropped photo paints on the front; `kit-next-cover-*.spec.ts`, `kit-next-book-carry*.spec.ts`, `kit-next-pages.spec.ts` green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` untouched

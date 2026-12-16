# polka-design-tray

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item polka-design-tray
Status: done

## Scope

P28a of Designer Spec `rd-prod-w3` §11 (lane `design-photo`). UI ref: kit `TrayLine` "One line", the Design pages
with photos (`photos-in-design`, `#/demo` Design). D8: no interface size.

- [ ] `design/slots/TrayLine.tsx` (replaces the stand-in) mounts `design/photo/TrayLineHost.tsx`: the kit's one-line
      `TrayLine`; `Show photos` opens wave 2's `TrayHost` (imported, unedited) over the same height key.
- [ ] `design/photo/usePlace.ts`: `Place photo…` → `state/replace`; a chosen tile → `place`; a tile carried onto a
      frame as in Arrange (`state/carry`); the tick's jump picks the frame in Design.
- [ ] `design/photo/fill.ts`: `Fill empty frames` of this spread in the tray's order by `fillSpread`, with the kit's
      off reasons and sentences.
- [ ] ⇧[ ⇧] change the layout in Design through P15b's hook (called, not edited).
- [ ] Musts in `e2e/polka-design-photos.spec.ts`: P1 "One line", "Photos shown", "Place photo…", "A placed photo
      under the pointer", "Going to its place"; P2 "Fill empty frames, one photo", "Fill, frames left over",
      "Fill off"; P3 "A layout by key". Visible Musts get paint checks.
- **Browser check:** `?ui=polka&testLibrary`, open a spread with an empty frame, click `Design`: the one-line tray
  under the table; `Show photos` opens the tray; carry a tile onto a frame; `Fill empty frames`; ⇧] changes the
  layout.

## Done when

`pnpm typecheck`, `pnpm deps`, `pnpm knip`, `pnpm check:polka-tree`, unit tests green, stryker ≥ 85 on own files;
`e2e/polka-design-photos.spec.ts` covers the Musts and passes; `e2e/polka-design-surface.spec.ts`,
`e2e/polka-tray.spec.ts` still green; PR body lists each Must with its test and any gap left out.

# demo-cover-design

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item demo-cover-design
Status: done

## Scope

Owner 2026-12-10 (dead-control backlog of #1021): in the new kit's `#/demo` the top bar's mode switch on the Cover and Endpaper screens does nothing (`cover/demo/CoverDemo.tsx` renders `TopBar` with no `onMode`). Kit-only (`uikit/next/src/cover/demo/**`); off-limit lanes (`design/demo/DesignDemo.tsx`, `demo/parts/DesignPart.tsx`, `demo/session.ts`, `frame/**`) are not edited. The cover in Design (`design/demo/DesignCover.tsx`) has no inspector (rd-design 4.9) and the walk cannot reach it without `DesignPart`, so `Design` opens the spread next to the screen in Design.

- [x] On the Cover and the front endpaper `Design` opens the first spread in Design (place `Design`, Inspector shown); on the back endpaper, the last spread
- [x] That view's `Arrange` returns to Arrange (place `Spread`)
- [x] New `e2e/kit-next-demo-fix-cover-design.spec.ts` (< 150 lines), `#/demo` at 1440×900, from Cover and from Endpaper
- **Browser check:** `#/demo` › Cover, and its `Next spread` (Front endpaper): `Design` lands on Design with the Inspector; `Arrange` lands on Spread
- **Done when:** the e2e above passes; the PR body lists each caller of the changed frames as fixed or left out with a reason

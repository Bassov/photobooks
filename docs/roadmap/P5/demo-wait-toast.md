# demo-wait-toast

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item demo-wait-toast
Status: done

Item L4 of stage `rd-demo-book-1` (Designer Spec `shared/design/rd-demo-book-1/spec.md` §4, §7, §8 check 7, §9 L4; hand-off `rd-demo-book-1.md` 4.6, `77`). Kit only, new tree (`uikit/next/src`): a picture that did not arrive keeps its place's colour and one toast says it, built on L1's `core/arrival.ts` and L2/L3's places.

## Scope

- [ ] `ui/Picture/usePhotoTrouble.ts` (+ unit test): one toast `photos-not-loaded` (triangle, `Photos did not load`, the second line, `Try again` → `retry`) while `failedCount() > 0`, closed at 0; a stack of hosts, only the newest mounted one shows it (Designer decision)
- [ ] Hosts (Spec 4): FrameDemo, TrayFrameDemo, BookDemo, SheetDemo, TrayRemoveDemo, CoverDemo (cover frame and endpaper frame), cover SettingsDemo, DesignDemo (its clipboard queue), masters ItemDemo, TagDemo, Books (`useBooksDrop` in `start/demo/state.ts`); `#/demo`'s product window has its own queue (FinishDemo's `FinishToasts`) and hands it to FrameDemo / CoverDemo → BookDemo, which call the hook with it
- [ ] Scenarios (Spec 7): `tray-photos` 09, `spread-list-panel` 15, `pasteboard-workspace` 07 `Photos did not load`; `cover-editor` 55 `Cover photo did not load`; `recents-home` 20 `Cover did not load`
- [ ] Count pins: `e2e/kit-next-start-books.spec.ts` (recents-home `1 of 20`, its list, `20 scenarios`)
- **Browser check:** `/uikit/next/#/full/spread-list-panel?scenario=Photos did not load`: every cell in its colour, `88 of 91 placed`, one toast 380 × 101.19 at (530, 674.81) with `Try again`
- **UI kit:** `uikit/next/src/ui/Picture/usePhotoTrouble.ts` (UI ref: uikit#/feature/spread-list-panel)

## Done when

- `e2e/kit-next-demo-wait-toast.spec.ts` covers Spec 8 check 7 with the numbers there (paint by `elementsFromPoint` and clipped pixels), and two hosts on one screen show one toast
- With the default fixture (no failures) no toast: every host's existing spec passes unchanged

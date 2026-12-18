# design-r115-cover-crop-range

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item design-r115-cover-crop-range
Status: done

Source: Designer parity rd-prod-w5 p4 NOT PASS (M332), Tracker Round 115.

## Scope

- [ ] M332: the cover front (`Photo all over`, portrait photo) and both endpaper sheets (landscape photo) keep their photo within the kit's range, |x| and |y| ≤ (zoom − 100) / 200 of the place: where a drag or the zoom slider sets the crop (`useCoverPhoto`, `useEndpaperPhoto`) and where a stored crop is drawn (`kitCrop`), so an old out-of-range crop draws clamped too. No bare ground on any step.
- [ ] Unit tests for the clamp; one e2e case in `e2e/polka-cover-photo.spec.ts`: sheet landscape and front portrait → drag 60 px at 100 %, far drag at 150 %, slider back to 100 %: 0 px bare at the place's edge (paint probe) each step, `translate(0%, 0%)` back at 100 %.
- [ ] Every caller that writes or draws a cover/endpaper crop is listed in the PR body as fixed or left out with a reason.
- **Kept (Designer):** zoom after a move keeps the photo point under the middle of the place; the 2560 px picture and thumb-then-swap stay; moving along slack at 100 % is out of scope (a design item). The landscape-front crop and Ctrl Z per drag (M309) stay as they are.
- **Browser check:** at 1440 × 900, Cover screen front and endpaper sheet: drag at 100 % does not move the photo; at 150 % it stops at 25 %; the slider back to 100 % draws `translate(0%, 0%)`.

## Done when

M332 numbers hold in e2e (0 px bare on every step, both places); M309/M321 cover tests still green; typecheck, deps, knip, lint, stryker ≥ 85 on touched files, `pnpm test:e2e:changed:quiet` green.

# design-r109-cover-photo-sharp

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item design-r109-cover-photo-sharp
Status: done

## Scope

Designer parity rd-prod-w5 p3 (Round 109, M321): the picture a place draws is not narrower than its box. On the sample trip the endpaper sheet draws a 1384 × 519 `img` from the tray's 640 × 480 thumb, still so 9 s after the drop; the front zoomed to 150 % draws 976 × 732 from it. `usePhotoUrl` returns `cached ?? thumb`, and the DerivedCache has nothing for the sample's photos.

- [x] M321: `usePhotoUrl` asks for a sharp tier of the photo (`requestTier` at 2560, after `sourceFileFor` retains the file the way the export and the thumb-miss decode reach it, so the sample's 3840 file and a library file both feed it) and swaps it in once decoded (`img.decode()` first, so the kit `Picture` finds it complete: no fade back to opacity 0); the thumb shows only until then
- [x] Unit tests for the new hook and `usePhotoUrl`; e2e `e2e/polka-cover-photo-paint.spec.ts` extended: on the endpaper sheet and the front, `naturalWidth ≥ drawn width × devicePixelRatio` within a few seconds, and the `img` never steps back from `data-pic="there"` / opacity 1 on the way
- **Browser check:** 1440 × 900, sample trip, carry a tray tile onto the front endpaper: the sheet's `img` paints the photo within 2 s and within a few seconds its `naturalWidth` is ≥ 1384 × DPR with no blink; the same on the front
- **Done when:** the checks above pass; M309's checks still pass; typecheck, deps, knip, lint, stryker ≥85 on touched files, `pnpm test:e2e:changed:quiet` green; PR body lists every `usePhotoUrl` caller as fixed or left out, and the open spread's frames (`usePaper`)
- **Hard nos:** no edits under `src/polka/editor/making/**`, `frame/**`, `tray/**`, `sample/**`, `spread/CropHost.tsx`, `design/photo/**`, `design/grid/**`, `masters/**`, `src/editor/LayoutCycle*`, `layouts/**`, `src/editor/EditorFrame.tsx`, `uikit/**`, `openspec/specs/session-state/spec.md`, `.github/**`, `scripts/**`, rule files, `docs/agent-*.md`

## Done note

`useSharpUrl` (new, `src/polka/cover/`) asks the tier cache for the photo's 2560 tier after `sourceFileFor` holds its file, and hands the address out only once `img.decode()` resolves; `usePhotoUrl` returns `sharp ?? cached ?? thumb`. Both callers, `useCoverPicture` (front, the Cover bar's design thumbs, the whole book's cover cell via `CoverFaceHost`) and `useEndpaperPhoto` (the sheet), are fixed through it. Left out: the open spread's frames (`usePaper`), which already ask for tiers by drawn size but read the file with `getAssetSource` only; holding the sample's file here also feeds them for a photo on the cover or an endpaper, the general fix sits in `src/photo/tierCache.ts` (not this lane). The browser check is the extended e2e (per-frame `data-pic` / opacity probe + `naturalWidth` vs box × DPR + paint probe); before the fix the endpaper check fails, after it both pass. `openSample` waits up to 20 s for the whole book: the sample is made after the editor opens and took over 5 s under local load.

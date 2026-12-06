# rd-cover-font-refused

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item rd-cover-font-refused
Status: done

## Scope

Redesign program stage `rd-cover`, item C18 (Owner 2026-12-05): a font file that cannot be added, in the new kit, kit only, new tree `uikit/next/` only; third of the font chain C16 → C17 → C18 → C19 → C20. Design: the Studio hand-offs `rd-cover` and `rd-cover-1` (4.4; `.k-fonts .k-warn.is-lines`, `SAYS`) and the Designer specs `rd-cover-1` (§3 the foot, 4.9.1 `fileKind`, 4.9.4, 4.9.6, §5 CV27–CV30, §6 C18, §7 C18) and `rd-cover` (§2, §3 `FontList`). Owner decisions D8 (no interface size), D9 (no Cyrillic in the new faces), D10. After C17 `rd-cover-font-adding`, C14 `WarnBlock`, F6 `Toast` `ToastRegion`. The unloaded font (`FontButton` `wrong`, the standing foot) stays C19.

- [ ] what the file is (`demo/fileKind.ts`): a zip header or `.zip` → an archive; not `.ttf` / `.otf` → not a font file; a `FontFace` that refuses the bytes → cannot be read as a font
- [ ] the foot of `FontList`: C14's `WarnBlock` in its several-line form, 4 px under the row, 224 wide, first sentence 600, the rest 400, the exact words of `demo/fontWords.ts`, `role="alert"` and the row's `aria-describedby`; focus on the row; the book, title and Undo untouched; it goes when the list closes or another file is chosen
- [ ] the answer that finds the list closed: the plain toast with the triangle, `<first sentence> No font was added`, gone after 4 s; reopened before the answer → the block, no toast
- [ ] scenarios CV27 `Not a font file: a zip archive`, CV28 `Not a font file: another file`, CV29 `Font file that cannot be read`, CV30 `File refused after the list closed`
- [ ] `e2e/kit-next-cover-font-refused.spec.ts`
- **Browser check:** `/uikit/next/#/full/cover-editor?scenario=Title%20font%20list&read=600` at 1440 × 900: `Add a font file…` with `Lato.zip` shows the block `Lato.zip is a zip archive. Unzip it and add a .ttf or .otf file from inside.` under the row, the list 417.5 tall with its bottom at 728; Esc during the read shows the toast `Lato.zip is a zip archive. No font was added` for 4 s
- **Done when:** `e2e/kit-next-cover-font-refused.spec.ts` green (CV27–CV30 with the Spec's numbers ±0.5 px, the toast's 4 s with the page's clock, one paint check that the block shows, a focus check); `kit-next-cover-*.spec.ts` and `kit-next-pages.spec.ts` green; `pnpm uikit:build && pnpm uikit:qa:quick` green; `uikit/src/**` untouched

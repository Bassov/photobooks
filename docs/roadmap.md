# Roadmap

Execution plan for the photobook editor. Architecture and decisions: `docs/future-architecture.md`.

This index and the item files under `docs/roadmap/` are the single source of truth for what gets built and in which order: issues, proposals and review notes are inputs until they land here. The UI kit **v0.10.0** (`uikit/`) is the UI/UX reference for roadmap items (screen / full / demo / feature routes), not a second plan.

Process: [roadmap/RULES.md](roadmap/RULES.md). One file per item: `roadmap/<milestone>/<slug>.md`. Retire a finished milestone with `pnpm roadmap archive <M>` (drops the index block and folder; git history is SoT). Change the index only with `pnpm roadmap` (`add` / `done` / `move` / `sync` / `archive`), never by hand.

## Order

Owner priorities (2026-10-29), kit **v0.10.0**:

1. **P1 — align the current editor to the kit.**
2. **P2 — add missing features iteratively** (kit-first).
3. **P3 — personal site.**
4. **P4 — print.**
5. **P5 — let other people make their own personal site** (kit-first).

Finished items are deleted from the index (git history is the record); M3 and M4 were retired. Items whose kit page was removed in v0.10 with no replacement, and kit-first items whose UI is absent from `uikit/src/sandbox` (Designer call B1, 2026-10-30), are held in `docs/backlog/`; Owner re-adds them with `pnpm roadmap add` once their kit page lands. "In the kit" means present in `uikit/src/sandbox` and wired into the `#/demo` editor, even if reachable only through a flag or shortcut (RULES.md); such items are scheduled with sandbox `file:line` refs and marked `kit: sandbox, not shown in #/demo` (Designer kit-first audit, 2026-10-30). Counts: P1 0 (all done; `archive P1` waits for its review cut), P2 12, P3 13, P4 10, P5 3 open (audit 2026-11-02, `roadmap-audit`); held in `docs/backlog/`: 3 kit-first (`guides-precise`, `kit2-undo-history` history list, `onboarding-others`) and 5 with their kit page removed (incl. `preflight-fixes`).

## P1 — Align the editor to the kit (v0.10.0)

**Review cut:** product screens look like kit v0.10.0 `#/demo`; stubs allowed, no fake controls. Done when: product screens match `#/demo` baseline steps 01–20, 23–26 and 39–49 by Designer review (21–22 land with P2 `parent-spreads`, 27–31 with P4 `pdf-export`, 32–38 with P3).

- [x] [feature] [design-r3-spread-shadow](roadmap/P1/design-r3-spread-shadow.md) — Bug: design-r3-spread-shadow: soft constant-px spread shadow (M35) + 72/588 stack gap (M36)
- [x] [feature] [fix-flaky-node-tests](roadmap/P1/fix-flaky-node-tests.md) — Bug: fix-flaky-node-tests: make 2 flaky node tests deterministic (root cause, no loosening)
- [x] [lite] [e2e-photo-fixture-race](roadmap/P1/e2e-photo-fixture-race.md) — Fix: e2e photo fixtures are rewritten while other workers import them
- [x] [feature] [design-r3-canvas-fit](roadmap/P1/design-r3-canvas-fit.md) — Bug: design-r3-canvas-fit: canvas Fit on spread change + click on a selected frame
- [x] [feature] [design-r4-polish](roadmap/P1/design-r4-polish.md) — Bug: design-r4-polish: drag hint, canvas-centred tool group, 31 px menu rows, sort dot, floor page-number rule
- [x] [feature] [design-r5-polish](roadmap/P1/design-r5-polish.md) — Bug: design-r5-polish: drag source keeps its photo, top-bar Library inset
- [x] [feature] [design-r7-canvas-chrome](roadmap/P1/design-r7-canvas-chrome.md) — Bug: design-r7-canvas-chrome: in-canvas chrome locked to zoom, no frame size pill
- [x] [feature] [design-r7-spreads](roadmap/P1/design-r7-spreads.md) — Bug: design-r7-spreads: single pages on their side, spread-list labels, new-spread drop pill and 104/588 gap
- [x] [feature] [design-r7-panels](roadmap/P1/design-r7-panels.md) — Bug: design-r7-panels: One per page layout, endpaper inspector top, filmstrip wheel, preview from cover, no inspector hide button
- [x] [feature] [design-r8-polish](roadmap/P1/design-r8-polish.md) — Bug: design-r8-polish: endpaper inspector spacing, single-page list rows, new-spread pill centring
- [x] [feature] [design-r9-letter-spacing](roadmap/P1/design-r9-letter-spacing.md) — Bug: design-r9-letter-spacing: uppercase section titles match the kit
- [x] [feature] [design-r10-chrome](roadmap/P1/design-r10-chrome.md) — Bug: design-r10-chrome: button font, layout picker and Create dialog match the kit
- [x] [feature] [design-r10-inspectors](roadmap/P1/design-r10-inspectors.md) — Bug: design-r10-inspectors: Cover/Book/Photo inspectors and segmented controls match the kit
- [x] [feature] [design-r10-library](roadmap/P1/design-r10-library.md) — Bug: design-r10-library: Welcome, Library and Settings match the kit
- [x] [feature] [design-r11-controls](roadmap/P1/design-r11-controls.md) — Bug: design-r11-controls: input font, secondary/pill buttons and Settings match the kit
- [x] [feature] [design-r11-topbar](roadmap/P1/design-r11-topbar.md) — Bug: design-r11-topbar: editor top bar controls match the kit
- [x] [feature] [cover-hires](roadmap/P1/cover-hires.md) — Bug: /next-roadmap-item cover-hires
- [x] [feature] [endpaper-hires](roadmap/P1/endpaper-hires.md) — Bug: /next-roadmap-item endpaper-hires
- [x] [feature] [design-r11-photo](roadmap/P1/design-r11-photo.md) — Bug: design-r11-photo: Photo inspector expanded sections match the kit
- [x] [feature] [design-r12-inspector](roadmap/P1/design-r12-inspector.md) — Bug: design-r12-inspector: Photo inspector field boxes, Caption offset and Crop "Done" button match the kit
- [x] [feature] [design-r11-canvas](roadmap/P1/design-r11-canvas.md) — Bug: design-r11-canvas: spine fold, spread-list thumbnail shadow and cover text match the kit
- [x] [feature] [design-r12-surfaces](roadmap/P1/design-r12-surfaces.md) — Bug: design-r12-surfaces: cover text positions, spread-list page cards and popover menus match the kit
- [x] [feature] [design-r13-polish](roadmap/P1/design-r13-polish.md) — Bug: design-r13-polish: book menu position and Caption section height match the kit
- [x] [feature] [design-r14-hide-framestyle](roadmap/P1/design-r14-hide-framestyle.md) — Bug: hide Frame style and Arrange in the Photo inspector (M78, Owner Q8)
- [x] [feature] [roadmap-audit](roadmap/P1/roadmap-audit.md) — Bug: /next-roadmap-item roadmap-audit
- [x] [feature] [import-relink-stall](roadmap/P1/import-relink-stall.md) — Bug: photo import stalls at 16 / 21 and a relink dialog opens during import
- [x] [prep] [decode-no-source-copy](roadmap/P1/decode-no-source-copy.md) — Decode worker: stop copying the original file to the main thread
- [x] [feature] [thumb-reload-cache-miss](roadmap/P1/thumb-reload-cache-miss.md) — Bug: gallery photos without a cached thumb stay gray after reload
- [x] [prep] [folder-manifest-batched-dims](roadmap/P1/folder-manifest-batched-dims.md) — Folder manifest: batch dimension patches, no lost updates
- [x] [prep] [decode-slot-busy-until-reply](roadmap/P1/decode-slot-busy-until-reply.md) — Decode pool: keep in-flight thumbs, never double-book a worker
- [x] [feature] [thumb-hot-cache](roadmap/P1/thumb-hot-cache.md) — Filmstrip: a thumb that loaded once never goes gray again
- [x] [prep] [thumb-scaled-decode](roadmap/P1/thumb-scaled-decode.md) — Decode thumbs with ImageDecoder at reduced scale
- [x] [feature] [thumb-bulk-hydrate](roadmap/P1/thumb-bulk-hydrate.md) — On book open, load all cached thumbs before the user scrolls
- [x] [feature] [perf-gate-short-loaf](roadmap/P1/perf-gate-short-loaf.md) — Bug: /next-roadmap-item perf-gate-short-loaf
- [x] [contingency] [thumb-pack-storage](roadmap/P1/thumb-pack-storage.md) — Store a folder's thumbs in one IndexedDB store (only if hydrate is slow)
- [x] [feature] [thumb-background-warm](roadmap/P1/thumb-background-warm.md) — Thumbs for the whole folder in the background
- [x] [feature] [thumb-warm-slice](roadmap/P1/thumb-warm-slice.md) — Bug: /next-roadmap-item thumb-warm-slice
- [x] [prep] [rescan-cheap-verify](roadmap/P1/rescan-cheap-verify.md) — Folder rescan on open: no per-file re-resolve, O(n) diff, parallel scan

## P2 — Missing features, iterative

**Review cut:** features removed or held in kit v0.10 come back one by one; items whose UI is in the kit sandbox carry sandbox refs (`rulers`, `guides`, `dpi-badge`, `text-blocks`, `live-captions`, `parent-guides`, `parent-overrides`, `page-numbers`); P1 `kit10-demo-expose-hidden` makes the hidden ones visible in `#/demo`. Only UI absent from the sandbox stays held in `docs/backlog/` until Designer adds the kit page. Owner and Designer decide the order.

- [x] [feature] [framestyle-arrange-unhide](roadmap/P2/framestyle-arrange-unhide.md) — Show Frame style and Arrange in the Photo inspector again, kit look (M78)
- [x] [feature] [arrange-lock](roadmap/P2/arrange-lock.md) — stacking and locking
- [x] [feature] [multi-select](roadmap/P2/multi-select.md) — group operations
- [x] [feature] [multi-select-move](roadmap/P2/multi-select-move.md) — group move
- [x] [feature] [multi-select-marquee](roadmap/P2/multi-select-marquee.md) — marquee selection
- [x] [feature] [locked-frame-swap](roadmap/P2/locked-frame-swap.md) — Bug: /next-roadmap-item locked-frame-swap
- [x] [feature] [unsupported-browser](roadmap/P2/unsupported-browser.md) — Bug: /next-roadmap-item unsupported-browser
- [x] [feature] [multi-select-inspector](roadmap/P2/multi-select-inspector.md) — multi-selection inspector: align, distribute, arrange, delete
- [x] [feature] [inspector-empty-after-grey](roadmap/P2/inspector-empty-after-grey.md) — Bug: /next-roadmap-item inspector-empty-after-grey
- [x] [feature] [settings-books-count-flash](roadmap/P2/settings-books-count-flash.md) — Bug: /next-roadmap-item settings-books-count-flash
- [ ] [feature] [text-blocks](roadmap/P2/text-blocks.md) — captions
- [ ] [feature] [live-captions-core](roadmap/P2/live-captions-core.md) — Bug: /next-roadmap-item live-captions-core
- [ ] [feature] [live-captions](roadmap/P2/live-captions.md) — captions from photo metadata
- [x] [feature] [frame-styles](roadmap/P2/frame-styles.md) — consistent frames across the book
- [x] [prep] [parent-spreads-schema](roadmap/P2/parent-spreads-schema.md) — parent spreads in the document
- [x] [feature] [filmstrip-stuck-thumbs](roadmap/P2/filmstrip-stuck-thumbs.md) — Bug: after a fling back and forth some filmstrip tiles never get a thumb
- [x] [feature] [warm-slice-scheduler-loaf](roadmap/P2/warm-slice-scheduler-loaf.md) — Bug: CI perf red on main (thumb warm slice / bulk hydrate fling LoAF)
- [x] [feature] [layout-picker-simplify](roadmap/P2/layout-picker-simplify.md) — Simpler Layout picker in the spread inspector (Owner product decision 2026-11-02)
- [x] [lite] [worker-ctx-trim](roadmap/P2/worker-ctx-trim.md) — worker-ctx-trim: compact preflight output and a short must-read for unattended workers
- [x] [lite] [worker-batch-tool-calls](roadmap/P2/worker-batch-tool-calls.md) — worker-batch-tool-calls: headless workers send independent tool calls in one message
- [x] [feature] [parent-spreads](roadmap/P2/parent-spreads.md) — parent spreads
- [x] [feature] [parent-spreads-edit](roadmap/P2/parent-spreads-edit.md) — parent spreads: edit in Masters mode
- [x] [prep] [perf-baseline-aware](roadmap/P2/perf-baseline-aware.md) — Bug: perf lane — a scenario red on main does not fail PRs that leave it alone
- [x] [feature] [editor-hidpi-photos](roadmap/P2/editor-hidpi-photos.md) — Bug: photos in the book editor look soft on 4K / HiDPI screens and visibly upgrade after a drop
- [x] [feature] [filmstrip-appledouble-skip](roadmap/P2/filmstrip-appledouble-skip.md) — Bug: filmstrip gray tiles from `._*` AppleDouble files; decode-failed photos return as blank tiles after reload
- [x] [feature] [kit-sync-canvas](roadmap/P2/kit-sync-canvas.md) — Bug: Kit sync W1: canvas strip, page numbers, new-spread pill, size pill, K1 (Designer kit-sync Spec)
- [x] [feature] [photo-slot-stretch](roadmap/P2/photo-slot-stretch.md) — Bug: a photo in a frame is stretched instead of cover-cropped
- [x] [feature] [layout-tile-states](roadmap/P2/layout-tile-states.md) — Bug: Layout tiles: hover/selected on the paper, thumb box follows the trim
- [x] [feature] [prod-kit-fixes](roadmap/P2/prod-kit-fixes.md) — Bug: prod differs from kit in 3 places (Designer kit-sync Spec P1–P3)
- [x] [feature] [kit-sync-book](roadmap/P2/kit-sync-book.md) — Kit sync W4: pastedown caption, cover inspector, library card title
- [x] [lite] [rig-bump-0-2-21](roadmap/P2/rig-bump-0-2-21.md) — rig-bump-0-2-21: bump ts-agent-rig to v0.2.21 (compact preflight run card)
- [x] [feature] [remove-cursor-support](roadmap/P2/remove-cursor-support.md) — Bug: /next-roadmap-item remove-cursor-support
- [x] [feature] [parent-spreads-inspector](roadmap/P2/parent-spreads-inspector.md) — parent spreads: master inspector (grid, guides, items)
- [x] [feature] [parent-spreads-inspector-guides](roadmap/P2/parent-spreads-inspector-guides.md) — parent spreads: master guides and rulers on the master canvas
- [x] [feature] [layout-grids-parent-inherit-core](roadmap/P2/layout-grids-parent-inherit-core.md) — Bug: /next-roadmap-item layout-grids-parent-inherit-core
- [x] [feature] [parent-spreads-perf](roadmap/P2/parent-spreads-perf.md) — parent spreads: edit perf gate
- [x] [feature] [kit-sync-chrome](roadmap/P2/kit-sync-chrome.md) — Bug: Kit sync W2: top-bar view toggles, no Add spread row, Preview = presentation mode (Designer kit-sync Spec)
- [x] [feature] [kit-sync-filmstrip](roadmap/P2/kit-sync-filmstrip.md) — Bug: Kit sync W5: filmstrip header Unplaced toggle + sort menu (Designer kit-sync Spec)
- [x] [feature] [design-r16-prod](roadmap/P2/design-r16-prod.md) — Bug: /next-roadmap-item design-r16-prod
- [x] [feature] [design-r16-kit-inspector](roadmap/P2/design-r16-kit-inspector.md) — Bug: /next-roadmap-item design-r16-kit-inspector
- [x] [feature] [kit-sync-inspector](roadmap/P2/kit-sync-inspector.md) — Bug: kit sync W3 — inspector head, layout picker, flip icons, page size chevron
- [x] [feature] [layout-grids-parent-inherit](roadmap/P2/layout-grids-parent-inherit.md) — grids on parent spreads
- [x] [feature] [parent-realign-gaps](roadmap/P2/parent-realign-gaps.md) — Bug: /next-roadmap-item parent-realign-gaps
- [x] [feature] [design-r17](roadmap/P2/design-r17.md) — Bug: /next-roadmap-item design-r17
- [x] [feature] [design-r16-kit-book](roadmap/P2/design-r16-kit-book.md) — Bug: /next-roadmap-item design-r16-kit-book
- [x] [feature] [site-photographer-demo](roadmap/P2/site-photographer-demo.md) — Bug: /next-roadmap-item site-photographer-demo
- [x] [feature] [parent-overrides-core](roadmap/P2/parent-overrides-core.md) — Bug: /next-roadmap-item parent-overrides-core
- [x] [feature] [parent-overrides-canvas](roadmap/P2/parent-overrides-canvas.md) — Bug: /next-roadmap-item parent-overrides-canvas
- [ ] [feature] [parent-overrides-copy-reselect](roadmap/P2/parent-overrides-copy-reselect.md) — Bug: /next-roadmap-item parent-overrides-copy-reselect
- [ ] [feature] [parent-overrides-guides](roadmap/P2/parent-overrides-guides.md) — Bug: /next-roadmap-item parent-overrides-guides
- [ ] [feature] [parent-overrides-kit](roadmap/P2/parent-overrides-kit.md) — Bug: /next-roadmap-item parent-overrides-kit
- [x] [feature] [text-frames-core](roadmap/P2/text-frames-core.md) — Bug: /next-roadmap-item text-frames-core
- [x] [feature] [text-frames-kit](roadmap/P2/text-frames-kit.md) — Bug: /next-roadmap-item text-frames-kit
- [x] [feature] [text-frames-editor](roadmap/P2/text-frames-editor.md) — Bug: /next-roadmap-item text-frames-editor
- [x] [feature] [parent-guides-kit](roadmap/P2/parent-guides-kit.md) — Bug: /next-roadmap-item parent-guides-kit
- [x] [feature] [roadmap-index-no-tick](roadmap/P2/roadmap-index-no-tick.md) — Bug: /next-roadmap-item roadmap-index-no-tick
- [x] [feature] [tab-leaves-presentation](roadmap/P2/tab-leaves-presentation.md) — Bug: /next-roadmap-item tab-leaves-presentation
- [x] [feature] [thumb-warm-memo](roadmap/P2/thumb-warm-memo.md) — Bug: /next-roadmap-item thumb-warm-memo
- [x] [feature] [roadmap-tick-tidy](roadmap/P2/roadmap-tick-tidy.md) — Bug: /next-roadmap-item roadmap-tick-tidy
- [x] [feature] [master-spread-both-pages](roadmap/P2/master-spread-both-pages.md) — Bug: /next-roadmap-item master-spread-both-pages
- [x] [feature] [default-master](roadmap/P2/default-master.md) — Bug: /next-roadmap-item default-master
- [x] [feature] [kit-thumbgrid-page-select](roadmap/P2/kit-thumbgrid-page-select.md) — Bug: /next-roadmap-item kit-thumbgrid-page-select
- [x] [feature] [prod-arrange-rulers-parity](roadmap/P2/prod-arrange-rulers-parity.md) — Bug: /next-roadmap-item prod-arrange-rulers-parity
- [x] [feature] [kit-focus-ring-style](roadmap/P2/kit-focus-ring-style.md) — Bug: /next-roadmap-item kit-focus-ring-style
- [x] [feature] [parent-guides](roadmap/P2/parent-guides.md) — guides on parent spreads
- [x] [feature] [parent-guides-snap](roadmap/P2/parent-guides-snap.md) — Bug: /next-roadmap-item parent-guides-snap
- [x] [feature] [parent-guides-prod-overhang](roadmap/P2/parent-guides-prod-overhang.md) — Bug: /next-roadmap-item parent-guides-prod-overhang
- [ ] [feature] [parent-overrides](roadmap/P2/parent-overrides.md) — change one spread without touching the parent
- [ ] [feature] [switch-size-parity](roadmap/P2/switch-size-parity.md) — Bug: /next-roadmap-item switch-size-parity
- [ ] [feature] [page-numbers](roadmap/P2/page-numbers.md) — page numbers
- [x] [feature] [page-numbers-kit](roadmap/P2/page-numbers-kit.md) — Bug: /next-roadmap-item page-numbers-kit
- [x] [feature] [page-numbers-core](roadmap/P2/page-numbers-core.md) — Bug: /next-roadmap-item page-numbers-core
- [ ] [feature] [user-templates](roadmap/P2/user-templates.md) — your own layouts

## P3 — Personal site

**Review cut:** your own live site with your books: viewer, lightbox, preview, publish, site and hosting settings, at 60 fps on a phone and a 27″ 4K screen.

- [x] [prep] [image-derivatives](roadmap/P3/image-derivatives.md) — web image pipeline
- [ ] [prep] [avif-encoder](roadmap/P3/avif-encoder.md) — AVIF derivatives (Security Review: dependency)
- [x] [prep] [publish-revisions](roadmap/P3/publish-revisions.md) — draft vs published
- [ ] [feature] [static-export-closeout](roadmap/P3/static-export-closeout.md) — Bug: /next-roadmap-item static-export-closeout
- [x] [feature] [user-templates-store](roadmap/P3/user-templates-store.md) — Bug: /next-roadmap-item user-templates-store
- [ ] [feature] [user-templates-picker](roadmap/P3/user-templates-picker.md) — Bug: /next-roadmap-item user-templates-picker
- [ ] [feature] [design-r20-kit-mod-arrows](roadmap/P3/design-r20-kit-mod-arrows.md) — Bug: /next-roadmap-item design-r20-kit-mod-arrows
- [ ] [feature] [user-templates-best-fit](roadmap/P3/user-templates-best-fit.md) — Bug: /next-roadmap-item user-templates-best-fit
- [ ] [feature] [site-viewer](roadmap/P3/site-viewer.md) — viewer entry
- [ ] [feature] [site-lightbox-kit](roadmap/P3/site-lightbox-kit.md) — Bug: /next-roadmap-item site-lightbox-kit
- [x] [feature] [site-viewer-render](roadmap/P3/site-viewer-render.md) — Bug: /next-roadmap-item site-viewer-render
- [x] [feature] [site-viewer-kit](roadmap/P3/site-viewer-kit.md) — Bug: /next-roadmap-item site-viewer-kit
- [ ] [feature] [site-preview-mode](roadmap/P3/site-preview-mode.md) — preview the site from the editor
- [ ] [feature] [site-lightbox](roadmap/P3/site-lightbox.md) — fullscreen and swipe
- [ ] [feature] [site-preview-embed](roadmap/P3/site-preview-embed.md) — Bug: /next-roadmap-item site-preview-embed
- [x] [prep] [static-export-core](roadmap/P3/static-export-core.md) — deterministic site tree
- [x] [feature] [static-export-writer](roadmap/P3/static-export-writer.md) — Bug: /next-roadmap-item static-export-writer
- [ ] [feature] [static-export-kit](roadmap/P3/static-export-kit.md) — Bug: /next-roadmap-item static-export-kit
- [ ] [feature] [static-export](roadmap/P3/static-export.md) — write `dist/`
- [ ] [prep] [derivative-tuning](roadmap/P3/derivative-tuning.md) — decide final sizes
- [x] [prep] [hosting-decision](roadmap/P3/hosting-decision.md) — spike
- [ ] [feature] [publish-core](roadmap/P3/publish-core.md) — Bug: /next-roadmap-item publish-core
- [ ] [feature] [e2e-related-local](roadmap/P3/e2e-related-local.md) — Bug: /next-roadmap-item e2e-related-local
- [ ] [lite] [cfix-lite-default](roadmap/P3/cfix-lite-default.md) — Bug: /next-roadmap-item cfix-lite-default
- [ ] [lite] [lite-status](roadmap/P3/lite-status.md) — Bug: /next-roadmap-item lite-status
- [ ] [lite] [site-reader-e2e-flake](roadmap/P3/site-reader-e2e-flake.md) — Bug: /next-roadmap-item site-reader-e2e-flake
- [ ] [lite] [main-red-print-test](roadmap/P3/main-red-print-test.md) — Bug: /next-roadmap-item main-red-print-test
- [ ] [feature] [design-r26-icon-classes](roadmap/P3/design-r26-icon-classes.md) — Bug: /next-roadmap-item design-r26-icon-classes
- [ ] [feature] [design-r27-hosting-buttons](roadmap/P3/design-r27-hosting-buttons.md) — Bug: /next-roadmap-item design-r27-hosting-buttons
- [ ] [feature] [design-r28-hosting](roadmap/P3/design-r28-hosting.md) — Bug: /next-roadmap-item design-r28-hosting
- [ ] [feature] [design-r29-hosting-copy](roadmap/P3/design-r29-hosting-copy.md) — Bug: /next-roadmap-item design-r29-hosting-copy
- [ ] [feature] [recents-home-captions](roadmap/P3/recents-home-captions.md) — Bug: /next-roadmap-item recents-home-captions
- [ ] [feature] [publish-site-flaky-2](roadmap/P3/publish-site-flaky-2.md) — Bug: /next-roadmap-item publish-site-flaky-2
- [ ] [lite] [code-scout-first](roadmap/P3/code-scout-first.md) — Bug: /next-roadmap-item code-scout-first
- [ ] [feature] [startpublish-raf-flaky](roadmap/P3/startpublish-raf-flaky.md) — Bug: /next-roadmap-item startpublish-raf-flaky
- [ ] [feature] [gl-faces-probe-flaky](roadmap/P3/gl-faces-probe-flaky.md) — Bug: /next-roadmap-item gl-faces-probe-flaky
- [ ] [feature] [design-r25-publish-cache](roadmap/P3/design-r25-publish-cache.md) — Bug: /next-roadmap-item design-r25-publish-cache
- [ ] [feature] [design-r27-button-styles](roadmap/P3/design-r27-button-styles.md) — Bug: /next-roadmap-item design-r27-button-styles
- [ ] [feature] [site-settings-opfs-flake](roadmap/P3/site-settings-opfs-flake.md) — Bug: /next-roadmap-item site-settings-opfs-flake
- [ ] [feature] [in-app-publish-kit](roadmap/P3/in-app-publish-kit.md) — Bug: /next-roadmap-item in-app-publish-kit
- [x] [feature] [uikit-qa-split-1](roadmap/P3/uikit-qa-split-1.md) — Bug: /next-roadmap-item uikit-qa-split-1
- [ ] [feature] [uikit-qa-split-2](roadmap/P3/uikit-qa-split-2.md) — Bug: /next-roadmap-item uikit-qa-split-2
- [ ] [feature] [uikit-qa-split-3](roadmap/P3/uikit-qa-split-3.md) — Bug: /next-roadmap-item uikit-qa-split-3
- [ ] [feature] [uikit-qa-split-4](roadmap/P3/uikit-qa-split-4.md) — Bug: /next-roadmap-item uikit-qa-split-4
- [ ] [feature] [uikit-qa-split-5](roadmap/P3/uikit-qa-split-5.md) — Bug: /next-roadmap-item uikit-qa-split-5
- [ ] [feature] [uikit-qa-split-6](roadmap/P3/uikit-qa-split-6.md) — Bug: /next-roadmap-item uikit-qa-split-6
- [ ] [feature] [in-app-publish-core](roadmap/P3/in-app-publish-core.md) — Bug: /next-roadmap-item in-app-publish-core
- [ ] [feature] [publish-site-flaky](roadmap/P3/publish-site-flaky.md) — Bug: /next-roadmap-item publish-site-flaky
- [ ] [feature] [e2e-ci-shard](roadmap/P3/e2e-ci-shard.md) — Bug: /next-roadmap-item e2e-ci-shard
- [ ] [lite] [e2e-slow-tests](roadmap/P3/e2e-slow-tests.md) — Bug: /next-roadmap-item e2e-slow-tests
- [ ] [lite] [deps-dev-outline-longhands](roadmap/P3/deps-dev-outline-longhands.md) — Bug: /next-roadmap-item deps-dev-outline-longhands
- [ ] [feature] [finalize-reliability](roadmap/P3/finalize-reliability.md) — Bug: /next-roadmap-item finalize-reliability
- [ ] [feature] [perf-workflow-merge-base](roadmap/P3/perf-workflow-merge-base.md) — Bug: /next-roadmap-item perf-workflow-merge-base
- [ ] [feature] [site-settings-kit](roadmap/P3/site-settings-kit.md) — Bug: /next-roadmap-item site-settings-kit
- [ ] [feature] [site-settings-core](roadmap/P3/site-settings-core.md) — Bug: /next-roadmap-item site-settings-core
- [ ] [lite] [code-scout-agent](roadmap/P3/code-scout-agent.md) — Bug: /next-roadmap-item code-scout-agent
- [ ] [lite] [lint-autofix-hook](roadmap/P3/lint-autofix-hook.md) — Bug: /next-roadmap-item lint-autofix-hook
- [ ] [feature] [publish-credentials-core](roadmap/P3/publish-credentials-core.md) — Bug: /next-roadmap-item publish-credentials-core
- [ ] [feature] [design-r25-publish-pill-kit](roadmap/P3/design-r25-publish-pill-kit.md) — Bug: /next-roadmap-item design-r25-publish-pill-kit
- [ ] [feature] [publish-credentials-kit](roadmap/P3/publish-credentials-kit.md) — Bug: /next-roadmap-item publish-credentials-kit
- [ ] [feature] [site-preview-mode-kit](roadmap/P3/site-preview-mode-kit.md) — kit Preview opens the site book page (Designer site-preview-mode item 1)
- [ ] [feature] [kit-undo-fixes](roadmap/P3/kit-undo-fixes.md) — Bug: /next-roadmap-item kit-undo-fixes
- [ ] [feature] [publish-credentials](roadmap/P3/publish-credentials.md) — connect the editor to your hosting (Security Review)
- [ ] [feature] [in-app-publish](roadmap/P3/in-app-publish.md) — publish button (Security Review)
- [ ] [feature] [site-settings](roadmap/P3/site-settings.md) — personalize the showcase

## P4 — Print

**Review cut:** a print PDF from the `#/demo` Print dialog (1 per sheet with a bleed checkbox; 2-up saddle-stitch and 4-up duplex with `booklet-imposition`) and a cover with the right spine; exporting never freezes the editor.

- [x] [prep] [print-model-schema](roadmap/P4/print-model-schema.md) — print settings and cover in the document
- [ ] [feature] [design-r19-cover-dots](roadmap/P4/design-r19-cover-dots.md) — Bug: /next-roadmap-item design-r19-cover-dots
- [x] [feature] [print-model-pbt-timeout](roadmap/P4/print-model-pbt-timeout.md) — Bug: print-model PBT times out in loaded pre-push runs
- [x] [prep] [print-profiles](roadmap/P4/print-profiles.md) — printer data
- [ ] [feature] [design-r18-kit-toggle](roadmap/P4/design-r18-kit-toggle.md) — Bug: /next-roadmap-item design-r18-kit-toggle
- [ ] [prep] [preflight-core](roadmap/P4/preflight-core.md) — pure preflight
- [ ] [prep] [pdf-painter](roadmap/P4/pdf-painter.md) — worker PDF painter (Security Review: dependency)
- [ ] [feature] [roadmap-status-sync-2](roadmap/P4/roadmap-status-sync-2.md) — Bug: /next-roadmap-item roadmap-status-sync-2
- [ ] [feature] [design-r23-delete-shadow](roadmap/P4/design-r23-delete-shadow.md) — Bug: /next-roadmap-item design-r23-delete-shadow
- [ ] [feature] [personal-site-kit-port](roadmap/P4/personal-site-kit-port.md) — Bug: /next-roadmap-item personal-site-kit-port
- [ ] [feature] [personal-site-kit-demo](roadmap/P4/personal-site-kit-demo.md) — Bug: /next-roadmap-item personal-site-kit-demo
- [ ] [feature] [site-texts-kit](roadmap/P4/site-texts-kit.md) — Bug: /next-roadmap-item site-texts-kit
- [ ] [feature] [design-r21-presets-actions](roadmap/P4/design-r21-presets-actions.md) — Bug: /next-roadmap-item design-r21-presets-actions
- [ ] [feature] [library-leave-flake](roadmap/P4/library-leave-flake.md) — Bug: /next-roadmap-item library-leave-flake
- [ ] [feature] [design-r22-crop-srcset](roadmap/P4/design-r22-crop-srcset.md) — Bug: /next-roadmap-item design-r22-crop-srcset
- [ ] [feature] [kit-preview-fold-strip](roadmap/P4/kit-preview-fold-strip.md) — Bug: /next-roadmap-item kit-preview-fold-strip
- [ ] [feature] [design-r21-profile-fields](roadmap/P4/design-r21-profile-fields.md) — Bug: /next-roadmap-item design-r21-profile-fields
- [ ] [prep] [pdf-color-tagging](roadmap/P4/pdf-color-tagging.md) — keep photo colors
- [ ] [feature] [pdf-frame-looks](roadmap/P4/pdf-frame-looks.md) — Bug: /next-roadmap-item pdf-frame-looks
- [ ] [feature] [pdf-min-pages](roadmap/P4/pdf-min-pages.md) — Bug: /next-roadmap-item pdf-min-pages
- [ ] [lite] [lint-no-wait-for-timeout](roadmap/P4/lint-no-wait-for-timeout.md) — Bug: /next-roadmap-item lint-no-wait-for-timeout
- [ ] [feature] [pdf-export-marks](roadmap/P4/pdf-export-marks.md) — Bug: /next-roadmap-item pdf-export-marks
- [ ] [feature] [pdf-export](roadmap/P4/pdf-export.md) — print PDF
- [ ] [lite] [design-r30-print-checkbox](roadmap/P4/design-r30-print-checkbox.md) — Bug: /next-roadmap-item design-r30-print-checkbox
- [ ] [feature] [booklet-imposition-core](roadmap/P4/booklet-imposition-core.md) — Bug: /next-roadmap-item booklet-imposition-core
- [ ] [feature] [site-final-data](roadmap/P4/site-final-data.md) — Bug: /next-roadmap-item site-final-data
- [ ] [feature] [pdf-export-kit](roadmap/P4/pdf-export-kit.md) — Bug: /next-roadmap-item pdf-export-kit
- [ ] [feature] [pdf-export-kit-pill](roadmap/P4/pdf-export-kit-pill.md) — Bug: /next-roadmap-item pdf-export-kit-pill
- [ ] [feature] [pdf-export-check](roadmap/P4/pdf-export-check.md) — Bug: /next-roadmap-item pdf-export-check
- [ ] [feature] [lightbox-timer-leak](roadmap/P4/lightbox-timer-leak.md) — Bug: /next-roadmap-item lightbox-timer-leak
- [ ] [feature] [static-export-viewer](roadmap/P4/static-export-viewer.md) — Bug: /next-roadmap-item static-export-viewer
- [ ] [prep] [pdf-captions](roadmap/P4/pdf-captions.md) — text in the PDF
- [ ] [feature] [site-final-painter](roadmap/P4/site-final-painter.md) — Bug: /next-roadmap-item site-final-painter
- [ ] [feature] [ratchet-merge-base-ci](roadmap/P4/ratchet-merge-base-ci.md) — Bug: /next-roadmap-item ratchet-merge-base-ci
- [ ] [feature] [cover-pdf-kit](roadmap/P4/cover-pdf-kit.md) — Bug: /next-roadmap-item cover-pdf-kit
- [ ] [feature] [cover-pdf-check](roadmap/P4/cover-pdf-check.md) — Bug: /next-roadmap-item cover-pdf-check
- [ ] [feature] [site-final-gl](roadmap/P4/site-final-gl.md) — Bug: /next-roadmap-item site-final-gl
- [ ] [contingency] [pdf-streaming](roadmap/P4/pdf-streaming.md) — only if `pdf-export` peak memory is too high
- [ ] [feature] [booklet-imposition](roadmap/P4/booklet-imposition.md) — home printing
- [ ] [feature] [cover-pdf-paint](roadmap/P4/cover-pdf-paint.md) — Bug: /next-roadmap-item cover-pdf-paint
- [ ] [feature] [cover-pdf](roadmap/P4/cover-pdf.md) — Bug: /next-roadmap-item cover-pdf
- [ ] [lite] [roadmap-status-sweep](roadmap/P4/roadmap-status-sweep.md) — Bug: /next-roadmap-item roadmap-status-sweep
- [ ] [feature] [design-r21-kit-presets](roadmap/P4/design-r21-kit-presets.md) — Bug: /next-roadmap-item design-r21-kit-presets
- [ ] [feature] [cover-editor-core](roadmap/P4/cover-editor-core.md) — Bug: /next-roadmap-item cover-editor-core
- [ ] [lite] [design-r31-cover-check](roadmap/P4/design-r31-cover-check.md) — Bug: /next-roadmap-item design-r31-cover-check
- [ ] [feature] [cover-editor-kit](roadmap/P4/cover-editor-kit.md) — Bug: /next-roadmap-item cover-editor-kit
- [ ] [feature] [site-final-home](roadmap/P4/site-final-home.md) — Bug: /next-roadmap-item site-final-home
- [ ] [feature] [site-final-room](roadmap/P4/site-final-room.md) — Bug: /next-roadmap-item site-final-room
- [ ] [feature] [site-final-preview](roadmap/P4/site-final-preview.md) — Bug: /next-roadmap-item site-final-preview
- [ ] [feature] [design-r24-site-prod](roadmap/P4/design-r24-site-prod.md) — Bug: /next-roadmap-item design-r24-site-prod
- [ ] [feature] [site-share-flaky](roadmap/P4/site-share-flaky.md) — Bug: /next-roadmap-item site-share-flaky
- [ ] [feature] [site-gl-dark-cleanup](roadmap/P4/site-gl-dark-cleanup.md) — Bug: /next-roadmap-item site-gl-dark-cleanup
- [ ] [feature] [cover-editor](roadmap/P4/cover-editor.md) — cover in the editor

## P5 — Others make their own personal site

**Review cut:** someone else gets their own library and site. **Kit-first:** Designer drafts the P5 kit pages (onboarding / account, own library + site, hosting / connect) before items are sliced (call D6); `printer-presets` and `connect-own-hosting` have a partial kit (Settings → Print presets / Hosting rows). `onboarding-others` is held in `docs/backlog/` until then.

- [ ] [prep] [publisher-targets](roadmap/P5/publisher-targets.md) — generalize publishing
- [ ] [feature] [rd-start-search](roadmap/P5/rd-start-search.md) — Bug: /next-roadmap-item rd-start-search
- [ ] [feature] [rd-start-rename](roadmap/P5/rd-start-rename.md) — Bug: /next-roadmap-item rd-start-rename
- [ ] [lite] [fill-book-chip-covered](roadmap/P5/fill-book-chip-covered.md) — Bug: /next-roadmap-item fill-book-chip-covered
- [ ] [lite] [rd-cover-tone](roadmap/P5/rd-cover-tone.md) — Bug: /next-roadmap-item rd-cover-tone
- [ ] [lite] [rd-foundation-feedback](roadmap/P5/rd-foundation-feedback.md) — Bug: /next-roadmap-item rd-foundation-feedback
- [ ] [lite] [rd-foundation-lists](roadmap/P5/rd-foundation-lists.md) — Bug: /next-roadmap-item rd-foundation-lists
- [ ] [feature] [rd-frame-topbar-states](roadmap/P5/rd-frame-topbar-states.md) — Bug: /next-roadmap-item rd-frame-topbar-states
- [ ] [feature] [rd-frame-table](roadmap/P5/rd-frame-table.md) — Bug: /next-roadmap-item rd-frame-table
- [ ] [feature] [rd-design-surface](roadmap/P5/rd-design-surface.md) — Bug: /next-roadmap-item rd-design-surface
- [ ] [feature] [rd-frame-preview](roadmap/P5/rd-frame-preview.md) — Bug: /next-roadmap-item rd-frame-preview
- [ ] [feature] [rd-book-paper](roadmap/P5/rd-book-paper.md) — Bug: /next-roadmap-item rd-book-paper
- [ ] [feature] [rd-book-arrange-photo](roadmap/P5/rd-book-arrange-photo.md) — Bug: /next-roadmap-item rd-book-arrange-photo
- [ ] [feature] [rd-book-replace-caption](roadmap/P5/rd-book-replace-caption.md) — Bug: /next-roadmap-item rd-book-replace-caption
- [ ] [feature] [rd-book-flatplan](roadmap/P5/rd-book-flatplan.md) — Bug: /next-roadmap-item rd-book-flatplan
- [ ] [feature] [rd-book-carry](roadmap/P5/rd-book-carry.md) — Bug: /next-roadmap-item rd-book-carry
- [ ] [feature] [rd-book-layouts-bar](roadmap/P5/rd-book-layouts-bar.md) — Bug: /next-roadmap-item rd-book-layouts-bar
- [ ] [feature] [rd-design-select](roadmap/P5/rd-design-select.md) — Bug: /next-roadmap-item rd-design-select
- [ ] [feature] [rd-book-layouts-sheet](roadmap/P5/rd-book-layouts-sheet.md) — Bug: /next-roadmap-item rd-book-layouts-sheet
- [ ] [feature] [rd-book-no-photos](roadmap/P5/rd-book-no-photos.md) — Bug: /next-roadmap-item rd-book-no-photos
- [ ] [feature] [rd-design-move-size](roadmap/P5/rd-design-move-size.md) — Bug: /next-roadmap-item rd-design-move-size
- [ ] [feature] [rd-design-inspector-frame](roadmap/P5/rd-design-inspector-frame.md) — Bug: /next-roadmap-item rd-design-inspector-frame
- [ ] [feature] [rd-design-view](roadmap/P5/rd-design-view.md) — Bug: /next-roadmap-item rd-design-view
- [ ] [feature] [rd-design-snap-more](roadmap/P5/rd-design-snap-more.md) — Bug: /next-roadmap-item rd-design-snap-more
- [ ] [feature] [rd-design-lock-turn](roadmap/P5/rd-design-lock-turn.md) — Bug: /next-roadmap-item rd-design-lock-turn
- [ ] [feature] [rd-design-small-handles](roadmap/P5/rd-design-small-handles.md) — Bug: /next-roadmap-item rd-design-small-handles
- [ ] [feature] [rd-frame-tray](roadmap/P5/rd-frame-tray.md) — Bug: /next-roadmap-item rd-frame-tray
- [ ] [feature] [rd-book-templates](roadmap/P5/rd-book-templates.md) — Bug: /next-roadmap-item rd-book-templates
- [ ] [feature] [rd-book-tray-remove](roadmap/P5/rd-book-tray-remove.md) — Bug: /next-roadmap-item rd-book-tray-remove
- [ ] [feature] [rd-book-folder-access](roadmap/P5/rd-book-folder-access.md) — Bug: /next-roadmap-item rd-book-folder-access
- [ ] [feature] [rd-frame-photobar](roadmap/P5/rd-frame-photobar.md) — Bug: /next-roadmap-item rd-frame-photobar
- [ ] [feature] [rd-shelf-book](roadmap/P5/rd-shelf-book.md) — Bug: /next-roadmap-item rd-shelf-book
- [ ] [feature] [rd-shelf-row](roadmap/P5/rd-shelf-row.md) — Bug: /next-roadmap-item rd-shelf-row
- [ ] [feature] [rd-shelf-phone](roadmap/P5/rd-shelf-phone.md) — Bug: /next-roadmap-item rd-shelf-phone
- [ ] [feature] [rd-shelf-reader](roadmap/P5/rd-shelf-reader.md) — Bug: /next-roadmap-item rd-shelf-reader
- [ ] [feature] [rd-finish-grow](roadmap/P5/rd-finish-grow.md) — Bug: /next-roadmap-item rd-finish-grow
- [ ] [feature] [rd-frame-menu-narrow](roadmap/P5/rd-frame-menu-narrow.md) — Bug: /next-roadmap-item rd-frame-menu-narrow
- [ ] [lite] [rd-settings-shop-edit-flake](roadmap/P5/rd-settings-shop-edit-flake.md) — Bug: /next-roadmap-item rd-settings-shop-edit-flake
- [ ] [feature] [rd-frame-shortcuts](roadmap/P5/rd-frame-shortcuts.md) — Bug: /next-roadmap-item rd-frame-shortcuts
- [ ] [feature] [rd-design-inspector-spread](roadmap/P5/rd-design-inspector-spread.md) — Bug: /next-roadmap-item rd-design-inspector-spread
- [ ] [feature] [rd-design-styles](roadmap/P5/rd-design-styles.md) — Bug: /next-roadmap-item rd-design-styles
- [ ] [lite] [rd-start-menu](roadmap/P5/rd-start-menu.md) — Bug: /next-roadmap-item rd-start-menu
- [ ] [lite] [rd-start-questions](roadmap/P5/rd-start-questions.md) — Bug: /next-roadmap-item rd-start-questions
- [ ] [feature] [rd-shelf-play-full](roadmap/P5/rd-shelf-play-full.md) — Bug: /next-roadmap-item rd-shelf-play-full
- [ ] [feature] [rd-shelf-zoom](roadmap/P5/rd-shelf-zoom.md) — Bug: /next-roadmap-item rd-shelf-zoom
- [ ] [lite] [rd-start-reading-narrow](roadmap/P5/rd-start-reading-narrow.md) — Bug: /next-roadmap-item rd-start-reading-narrow
- [ ] [lite] [rd-foundation-choices](roadmap/P5/rd-foundation-choices.md) — Bug: /next-roadmap-item rd-foundation-choices
- [ ] [lite] [rd-card-order-fix](roadmap/P5/rd-card-order-fix.md) — Bug: /next-roadmap-item rd-card-order-fix
- [ ] [lite] [pr-policy-startup-fix](roadmap/P5/pr-policy-startup-fix.md) — Bug: /next-roadmap-item pr-policy-startup-fix
- [ ] [feature] [local-ratchet-merge-base](roadmap/P5/local-ratchet-merge-base.md) — Bug: /next-roadmap-item local-ratchet-merge-base
- [ ] [lite] [promo-carousel-stills](roadmap/P5/promo-carousel-stills.md) — Bug: /next-roadmap-item promo-carousel-stills
- [ ] [lite] [promo-carousel-render](roadmap/P5/promo-carousel-render.md) — Bug: /next-roadmap-item promo-carousel-render
- [ ] [feature] [rd-frame-tray-reading](roadmap/P5/rd-frame-tray-reading.md) — Bug: /next-roadmap-item rd-frame-tray-reading
- [ ] [lite] [rd-foundation-foundations](roadmap/P5/rd-foundation-foundations.md) — Bug: /next-roadmap-item rd-foundation-foundations
- [ ] [lite] [rd-foundation-selects](roadmap/P5/rd-foundation-selects.md) — Bug: /next-roadmap-item rd-foundation-selects
- [ ] [feature] [rd-finish-sheet](roadmap/P5/rd-finish-sheet.md) — Bug: /next-roadmap-item rd-finish-sheet
- [ ] [feature] [rd-finish-check](roadmap/P5/rd-finish-check.md) — Bug: /next-roadmap-item rd-finish-check
- [ ] [feature] [rd-settings-page](roadmap/P5/rd-settings-page.md) — Bug: /next-roadmap-item rd-settings-page
- [ ] [feature] [rd-start-unsupported](roadmap/P5/rd-start-unsupported.md) — Bug: /next-roadmap-item rd-start-unsupported
- [ ] [feature] [rd-settings-library-site](roadmap/P5/rd-settings-library-site.md) — Bug: /next-roadmap-item rd-settings-library-site
- [ ] [feature] [rd-settings-shops](roadmap/P5/rd-settings-shops.md) — Bug: /next-roadmap-item rd-settings-shops
- [ ] [feature] [rd-settings-shop-edit](roadmap/P5/rd-settings-shop-edit.md) — Bug: /next-roadmap-item rd-settings-shop-edit
- [ ] [feature] [rd-settings-keys](roadmap/P5/rd-settings-keys.md) — Bug: /next-roadmap-item rd-settings-keys
- [ ] [feature] [rd-settings-connected](roadmap/P5/rd-settings-connected.md) — Bug: /next-roadmap-item rd-settings-connected
- [ ] [feature] [rd-settings-setup](roadmap/P5/rd-settings-setup.md) — Bug: /next-roadmap-item rd-settings-setup
- [ ] [feature] [rd-settings-setup-run](roadmap/P5/rd-settings-setup-run.md) — Bug: /next-roadmap-item rd-settings-setup-run
- [ ] [feature] [rd-settings-change-folder](roadmap/P5/rd-settings-change-folder.md) — Bug: /next-roadmap-item rd-settings-change-folder
- [ ] [lite] [promo-carousel-4x5](roadmap/P5/promo-carousel-4x5.md) — Bug: /next-roadmap-item promo-carousel-4x5
- [ ] [feature] [promo-reels-motion](roadmap/P5/promo-reels-motion.md) — Bug: /next-roadmap-item promo-reels-motion
- [ ] [feature] [rd-finish-options](roadmap/P5/rd-finish-options.md) — Bug: /next-roadmap-item rd-finish-options
- [ ] [feature] [rd-finish-pdf-run](roadmap/P5/rd-finish-pdf-run.md) — Bug: /next-roadmap-item rd-finish-pdf-run
- [ ] [feature] [rd-finish-uploads](roadmap/P5/rd-finish-uploads.md) — Bug: /next-roadmap-item rd-finish-uploads
- [ ] [feature] [rd-cover-face](roadmap/P5/rd-cover-face.md) — Bug: /next-roadmap-item rd-cover-face
- [ ] [feature] [rd-cover-screen](roadmap/P5/rd-cover-screen.md) — Bug: /next-roadmap-item rd-cover-screen
- [ ] [feature] [rd-cover-bar](roadmap/P5/rd-cover-bar.md) — Bug: /next-roadmap-item rd-cover-bar
- [ ] [lite] [qa-settings-pill](roadmap/P5/qa-settings-pill.md) — Bug: /next-roadmap-item qa-settings-pill
- [ ] [feature] [qa-stale-chunk](roadmap/P5/qa-stale-chunk.md) — Bug: /next-roadmap-item qa-stale-chunk
- [ ] [feature] [rd-finish-button](roadmap/P5/rd-finish-button.md) — Bug: /next-roadmap-item rd-finish-button
- [ ] [lite] [qa-preview-cover](roadmap/P5/qa-preview-cover.md) — Bug: /next-roadmap-item qa-preview-cover
- [ ] [lite] [design-r42-fill-popover-prod](roadmap/P5/design-r42-fill-popover-prod.md) — Bug: /next-roadmap-item design-r42-fill-popover-prod
- [ ] [lite] [design-r34-is-kit](roadmap/P5/design-r34-is-kit.md) — Bug: /next-roadmap-item design-r34-is-kit
- [ ] [lite] [qa-guide-frame-move](roadmap/P5/qa-guide-frame-move.md) — Bug: /next-roadmap-item qa-guide-frame-move
- [ ] [lite] [promo-video-capture](roadmap/P5/promo-video-capture.md) — Bug: /next-roadmap-item promo-video-capture
- [ ] [feature] [promo-video-motion](roadmap/P5/promo-video-motion.md) — Bug: /next-roadmap-item promo-video-motion
- [ ] [lite] [dependabot-ignore-patched](roadmap/P5/dependabot-ignore-patched.md) — Bug: /next-roadmap-item dependabot-ignore-patched
- [ ] [lite] [ci-apt-retry](roadmap/P5/ci-apt-retry.md) — Bug: /next-roadmap-item ci-apt-retry
- [ ] [lite] [design-r44-relink-border-prod](roadmap/P5/design-r44-relink-border-prod.md) — Bug: /next-roadmap-item design-r44-relink-border-prod
- [ ] [lite] [e2e-burn-in-cap](roadmap/P5/e2e-burn-in-cap.md) — Bug: /next-roadmap-item e2e-burn-in-cap
- [ ] [lite] [placed-badge-kit](roadmap/P5/placed-badge-kit.md) — Bug: /next-roadmap-item placed-badge-kit
- [ ] [feature] [placed-badge](roadmap/P5/placed-badge.md) — Bug: /next-roadmap-item placed-badge
- [ ] [feature] [rig-pin-0-2-24](roadmap/P5/rig-pin-0-2-24.md) — Bug: /next-roadmap-item rig-pin-0-2-24
- [ ] [feature] [direct-crop-core](roadmap/P5/direct-crop-core.md) — Bug: /next-roadmap-item direct-crop-core
- [ ] [feature] [filmstrip-resize-kit](roadmap/P5/filmstrip-resize-kit.md) — Bug: /next-roadmap-item filmstrip-resize-kit
- [ ] [feature] [filmstrip-resize](roadmap/P5/filmstrip-resize.md) — Bug: /next-roadmap-item filmstrip-resize
- [ ] [feature] [direct-crop-kit](roadmap/P5/direct-crop-kit.md) — Bug: /next-roadmap-item direct-crop-kit
- [ ] [feature] [connect-own-hosting-kit](roadmap/P5/connect-own-hosting-kit.md) — Bug: /next-roadmap-item connect-own-hosting-kit
- [ ] [feature] [connect-own-hosting-relay](roadmap/P5/connect-own-hosting-relay.md) — Bug: /next-roadmap-item connect-own-hosting-relay
- [ ] [lite] [placed-badge-core](roadmap/P5/placed-badge-core.md) — Bug: /next-roadmap-item placed-badge-core
- [ ] [feature] [site-cover-title-font](roadmap/P5/site-cover-title-font.md) — Bug: /next-roadmap-item site-cover-title-font
- [ ] [feature] [design-r24-site-kit](roadmap/P5/design-r24-site-kit.md) — Bug: /next-roadmap-item design-r24-site-kit
- [ ] [feature] [direct-crop](roadmap/P5/direct-crop.md) — Bug: /next-roadmap-item direct-crop
- [ ] [feature] [direct-crop-pinned](roadmap/P5/direct-crop-pinned.md) — Bug: /next-roadmap-item direct-crop-pinned
- [ ] [lite] [camera-crop-race](roadmap/P5/camera-crop-race.md) — Bug: /next-roadmap-item camera-crop-race
- [ ] [feature] [design-r32-crop-prod](roadmap/P5/design-r32-crop-prod.md) — Bug: /next-roadmap-item design-r32-crop-prod
- [ ] [lite] [design-r32-crop-kit](roadmap/P5/design-r32-crop-kit.md) — Bug: /next-roadmap-item design-r32-crop-kit
- [ ] [lite] [a5-fit-parity](roadmap/P5/a5-fit-parity.md) — Bug: /next-roadmap-item a5-fit-parity
- [ ] [feature] [polish-type](roadmap/P5/polish-type.md) — Bug: /next-roadmap-item polish-type
- [ ] [feature] [polish-surface](roadmap/P5/polish-surface.md) — Bug: /next-roadmap-item polish-surface
- [ ] [feature] [cover-empty-cloth](roadmap/P5/cover-empty-cloth.md) — Bug: /next-roadmap-item cover-empty-cloth
- [ ] [lite] [inspector-rotate-row](roadmap/P5/inspector-rotate-row.md) — Bug: /next-roadmap-item inspector-rotate-row
- [ ] [lite] [design-r33-forms-prod](roadmap/P5/design-r33-forms-prod.md) — Bug: /next-roadmap-item design-r33-forms-prod
- [ ] [lite] [design-r34-is-prod](roadmap/P5/design-r34-is-prod.md) — Bug: /next-roadmap-item design-r34-is-prod
- [ ] [feature] [connect-own-hosting-core](roadmap/P5/connect-own-hosting-core.md) — Bug: /next-roadmap-item connect-own-hosting-core
- [ ] [feature] [connect-own-hosting](roadmap/P5/connect-own-hosting.md) — bring your own hosting (Security Review)
- [ ] [feature] [polish-icons-chrome](roadmap/P5/polish-icons-chrome.md) — Bug: /next-roadmap-item polish-icons-chrome
- [ ] [lite] [design-r33-filmstrip-prod](roadmap/P5/design-r33-filmstrip-prod.md) — Bug: /next-roadmap-item design-r33-filmstrip-prod
- [ ] [lite] [design-r35-filmstrip-end-prod](roadmap/P5/design-r35-filmstrip-end-prod.md) — Bug: /next-roadmap-item design-r35-filmstrip-end-prod
- [ ] [lite] [design-r35-filmstrip-wheel-kit](roadmap/P5/design-r35-filmstrip-wheel-kit.md) — Bug: /next-roadmap-item design-r35-filmstrip-wheel-kit
- [ ] [feature] [fill-book-kit](roadmap/P5/fill-book-kit.md) — Bug: /next-roadmap-item fill-book-kit
- [ ] [lite] [design-r40-relink-prod](roadmap/P5/design-r40-relink-prod.md) — Bug: /next-roadmap-item design-r40-relink-prod
- [ ] [feature] [design-r43-badge-jump-prod](roadmap/P5/design-r43-badge-jump-prod.md) — Bug: /next-roadmap-item design-r43-badge-jump-prod
- [ ] [lite] [design-r45-badge-jump-fit-prod](roadmap/P5/design-r45-badge-jump-fit-prod.md) — Bug: /next-roadmap-item design-r45-badge-jump-fit-prod
- [ ] [lite] [design-r38-badge-reveal-kit](roadmap/P5/design-r38-badge-reveal-kit.md) — Bug: /next-roadmap-item design-r38-badge-reveal-kit
- [ ] [lite] [design-r37-dialog-title-prod](roadmap/P5/design-r37-dialog-title-prod.md) — Bug: /next-roadmap-item design-r37-dialog-title-prod
- [ ] [lite] [site-reader-gl-ready](roadmap/P5/site-reader-gl-ready.md) — Bug: /next-roadmap-item site-reader-gl-ready
- [ ] [lite] [design-r39-chevron-prod](roadmap/P5/design-r39-chevron-prod.md) — Bug: /next-roadmap-item design-r39-chevron-prod
- [ ] [lite] [cycle-layouts-core](roadmap/P5/cycle-layouts-core.md) — Bug: /next-roadmap-item cycle-layouts-core
- [ ] [lite] [design-r36-menu-kit](roadmap/P5/design-r36-menu-kit.md) — Bug: /next-roadmap-item design-r36-menu-kit
- [ ] [lite] [design-r38-badge-reveal-prod](roadmap/P5/design-r38-badge-reveal-prod.md) — Bug: /next-roadmap-item design-r38-badge-reveal-prod
- [ ] [feature] [cycle-layouts-kit](roadmap/P5/cycle-layouts-kit.md) — Bug: /next-roadmap-item cycle-layouts-kit
- [ ] [feature] [cycle-layouts](roadmap/P5/cycle-layouts.md) — Bug: /next-roadmap-item cycle-layouts
- [ ] [lite] [design-r41-esc-kit](roadmap/P5/design-r41-esc-kit.md) — Bug: /next-roadmap-item design-r41-esc-kit
- [ ] [feature] [polish-warm-chrome](roadmap/P5/polish-warm-chrome.md) — Bug: /next-roadmap-item polish-warm-chrome
- [ ] [feature] [filmstrip-lowres-quiet](roadmap/P5/filmstrip-lowres-quiet.md) — Bug: /next-roadmap-item filmstrip-lowres-quiet
- [ ] [feature] [walkthrough-port](roadmap/P5/walkthrough-port.md) — Bug: /next-roadmap-item walkthrough-port
- [ ] [feature] [site-demos-port](roadmap/P5/site-demos-port.md) — Bug: /next-roadmap-item site-demos-port
- [ ] [lite] [deps-dev-unsafe-class](roadmap/P5/deps-dev-unsafe-class.md) — Bug: /next-roadmap-item deps-dev-unsafe-class
- [ ] [lite] [deps-prod-twmerge-leading](roadmap/P5/deps-prod-twmerge-leading.md) — Bug: /next-roadmap-item deps-prod-twmerge-leading
- [ ] [lite] [deps-dev-zod-error-key](roadmap/P5/deps-dev-zod-error-key.md) — Bug: /next-roadmap-item deps-dev-zod-error-key
- [ ] [lite] [promo-motion-sec-overrides](roadmap/P5/promo-motion-sec-overrides.md) — Bug: /next-roadmap-item promo-motion-sec-overrides
- [ ] [process] [e2e-related-kit](roadmap/P5/e2e-related-kit.md) — Bug: /next-roadmap-item e2e-related-kit
- [ ] [feature] [interface-size-core](roadmap/P5/interface-size-core.md) — Bug: /next-roadmap-item interface-size-core
- [ ] [feature] [interface-size-pointer](roadmap/P5/interface-size-pointer.md) — Bug: /next-roadmap-item interface-size-pointer
- [ ] [lite] [prod-qa-walkthrough](roadmap/P5/prod-qa-walkthrough.md) — Bug: /next-roadmap-item prod-qa-walkthrough
- [ ] [feature] [qa-blob-revoked](roadmap/P5/qa-blob-revoked.md) — Bug: /next-roadmap-item qa-blob-revoked
- [ ] [feature] [qa-import-loaf](roadmap/P5/qa-import-loaf.md) — Bug: /next-roadmap-item qa-import-loaf
- [ ] [lite] [unit-test-timeouts](roadmap/P5/unit-test-timeouts.md) — Bug: /next-roadmap-item unit-test-timeouts
- [ ] [lite] [design-r48-esc-resize](roadmap/P5/design-r48-esc-resize.md) — Bug: /next-roadmap-item design-r48-esc-resize
- [ ] [lite] [design-r49-esc-resize-select](roadmap/P5/design-r49-esc-resize-select.md) — Bug: /next-roadmap-item design-r49-esc-resize-select
- [ ] [lite] [design-r47-esc-tooltip](roadmap/P5/design-r47-esc-tooltip.md) — Bug: /next-roadmap-item design-r47-esc-tooltip
- [ ] [lite] [design-r46-cycle-pill](roadmap/P5/design-r46-cycle-pill.md) — Bug: /next-roadmap-item design-r46-cycle-pill
- [ ] [feature] [interface-size](roadmap/P5/interface-size.md) — Bug: /next-roadmap-item interface-size
- [ ] [lite] [kit-undo-dup-select](roadmap/P5/kit-undo-dup-select.md) — Bug: /next-roadmap-item kit-undo-dup-select
- [ ] [feature] [interface-size-modals](roadmap/P5/interface-size-modals.md) — Bug: /next-roadmap-item interface-size-modals
- [ ] [feature] [interface-size-popovers](roadmap/P5/interface-size-popovers.md) — Bug: /next-roadmap-item interface-size-popovers
- [ ] [feature] [fill-book-core](roadmap/P5/fill-book-core.md) — Bug: /next-roadmap-item fill-book-core
- [ ] [feature] [fill-book](roadmap/P5/fill-book.md) — Bug: /next-roadmap-item fill-book
- [ ] [feature] [prepush-scoped-units](roadmap/P5/prepush-scoped-units.md) — Bug: /next-roadmap-item prepush-scoped-units
- [ ] [lite] [ratchet-merge-base](roadmap/P5/ratchet-merge-base.md) — Bug: /next-roadmap-item ratchet-merge-base
- [ ] [feature] [interface-size-kit](roadmap/P5/interface-size-kit.md) — Bug: /next-roadmap-item interface-size-kit
- [ ] [feature] [interface-size-kit-overlays](roadmap/P5/interface-size-kit-overlays.md) — Bug: /next-roadmap-item interface-size-kit-overlays
- [ ] [lite] [ci-flakes](roadmap/P5/ci-flakes.md) — Bug: /next-roadmap-item ci-flakes
- [ ] [feature] [stryker-ci-green](roadmap/P5/stryker-ci-green.md) — Bug: /next-roadmap-item stryker-ci-green
- [ ] [feature] [printer-presets-core](roadmap/P5/printer-presets-core.md) — Bug: /next-roadmap-item printer-presets-core
- [ ] [feature] [printer-presets-kit](roadmap/P5/printer-presets-kit.md) — Bug: /next-roadmap-item printer-presets-kit
- [ ] [lite] [e2e-coverage-per-worker](roadmap/P5/e2e-coverage-per-worker.md) — Bug: /next-roadmap-item e2e-coverage-per-worker
- [ ] [feature] [frame-copy-paste-kit](roadmap/P5/frame-copy-paste-kit.md) — Bug: /next-roadmap-item frame-copy-paste-kit
- [ ] [feature] [printer-presets](roadmap/P5/printer-presets.md) — print for everyone
- [ ] [feature] [frame-copy-paste-core](roadmap/P5/frame-copy-paste-core.md) — Bug: /next-roadmap-item frame-copy-paste-core
- [ ] [feature] [frame-copy-paste](roadmap/P5/frame-copy-paste.md) — Bug: /next-roadmap-item frame-copy-paste
- [ ] [lite] [frame-alt-duplicate-kit](roadmap/P5/frame-alt-duplicate-kit.md) — Bug: /next-roadmap-item frame-alt-duplicate-kit
- [ ] [feature] [frame-alt-duplicate](roadmap/P5/frame-alt-duplicate.md) — Bug: /next-roadmap-item frame-alt-duplicate
- [ ] [feature] [frame-menu-kit](roadmap/P5/frame-menu-kit.md) — Bug: /next-roadmap-item frame-menu-kit
- [ ] [feature] [photo-pick-kit](roadmap/P5/photo-pick-kit.md) — Bug: /next-roadmap-item photo-pick-kit
- [ ] [feature] [photo-pick](roadmap/P5/photo-pick.md) — Bug: /next-roadmap-item photo-pick
- [ ] [feature] [frame-context-menu](roadmap/P5/frame-context-menu.md) — Bug: /next-roadmap-item frame-context-menu
- [ ] [feature] [design-r36-menu-prod](roadmap/P5/design-r36-menu-prod.md) — Bug: /next-roadmap-item design-r36-menu-prod
- [ ] [lite] [roadmap-status-sync](roadmap/P5/roadmap-status-sync.md) — Bug: /next-roadmap-item roadmap-status-sync
- [ ] [feature] [printer-presets-kit-book](roadmap/P5/printer-presets-kit-book.md) — Bug: /next-roadmap-item printer-presets-kit-book
- [ ] [lite] [deps-dev-knip-relink](roadmap/P5/deps-dev-knip-relink.md) — Bug: /next-roadmap-item deps-dev-knip-relink
- [ ] [feature] [spread-thumb-grey-backing](roadmap/P5/spread-thumb-grey-backing.md) — Bug: /next-roadmap-item spread-thumb-grey-backing
- [ ] [feature] [page-count-mismatch](roadmap/P5/page-count-mismatch.md) — Bug: /next-roadmap-item page-count-mismatch
- [ ] [feature] [e2e-paint-probe](roadmap/P5/e2e-paint-probe.md) — Bug: /next-roadmap-item e2e-paint-probe
- [ ] [feature] [kit-gaps](roadmap/P5/kit-gaps.md) — Bug: /next-roadmap-item kit-gaps
- [ ] [feature] [live-captions-kit](roadmap/P5/live-captions-kit.md) — Bug: /next-roadmap-item live-captions-kit
- [ ] [feature] [text-blocks-close](roadmap/P5/text-blocks-close.md) — Bug: /next-roadmap-item text-blocks-close
- [ ] [feature] [parent-overrides-inspector](roadmap/P5/parent-overrides-inspector.md) — Bug: /next-roadmap-item parent-overrides-inspector
- [ ] [feature] [site-lightbox-zoom-core](roadmap/P5/site-lightbox-zoom-core.md) — Bug: /next-roadmap-item site-lightbox-zoom-core
- [ ] [feature] [cover-back-fill](roadmap/P5/cover-back-fill.md) — Bug: /next-roadmap-item cover-back-fill
- [ ] [lite] [rd-foundation-tree](roadmap/P5/rd-foundation-tree.md) — Bug: /next-roadmap-item rd-foundation-tree
- [ ] [lite] [rd-foundation-buttons](roadmap/P5/rd-foundation-buttons.md) — Bug: /next-roadmap-item rd-foundation-buttons
- [ ] [lite] [rd-foundation-toggles](roadmap/P5/rd-foundation-toggles.md) — Bug: /next-roadmap-item rd-foundation-toggles
- [ ] [lite] [rd-foundation-fields](roadmap/P5/rd-foundation-fields.md) — Bug: /next-roadmap-item rd-foundation-fields
- [ ] [lite] [rd-foundation-main-green](roadmap/P5/rd-foundation-main-green.md) — Bug: /next-roadmap-item rd-foundation-main-green
- [ ] [lite] [rd-foundation-overlays](roadmap/P5/rd-foundation-overlays.md) — Bug: /next-roadmap-item rd-foundation-overlays
- [ ] [lite] [rd-foundation-index](roadmap/P5/rd-foundation-index.md) — Bug: /next-roadmap-item rd-foundation-index
- [ ] [lite] [rd-foundation-pages](roadmap/P5/rd-foundation-pages.md) — Bug: /next-roadmap-item rd-foundation-pages
- [ ] [lite] [rd-foundation-links-cards](roadmap/P5/rd-foundation-links-cards.md) — Bug: /next-roadmap-item rd-foundation-links-cards
- [ ] [feature] [rd-frame-shell](roadmap/P5/rd-frame-shell.md) — Bug: /next-roadmap-item rd-frame-shell
- [ ] [lite] [rd-start-shell](roadmap/P5/rd-start-shell.md) — Bug: /next-roadmap-item rd-start-shell
- [ ] [lite] [rd-start-library](roadmap/P5/rd-start-library.md) — Bug: /next-roadmap-item rd-start-library
- [ ] [lite] [rd-start-drop](roadmap/P5/rd-start-drop.md) — Bug: /next-roadmap-item rd-start-drop
- [ ] [lite] [rd-start-books](roadmap/P5/rd-start-books.md) — Bug: /next-roadmap-item rd-start-books

## Deferred (not scheduled)

Not scheduled, not items: [roadmap/DEFERRED.md](roadmap/DEFERRED.md). Former roadmap items waiting for an explicit re-add live in [docs/backlog/](backlog/README.md). To schedule either, the owner asks for an `add`.

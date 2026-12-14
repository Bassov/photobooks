# polka-sample-gate

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item polka-sample-gate
Status: done

## Scope

`[prep]` P08a of `rd-prod-w1` (spec §9 P08a, §2, §10), a gate with its openspec proposal and a **Security Review
(a remote source)**. No UI: P08b draws the sample line. No `uikit/**`, `src/polka/screens/**`, `src/polka/start/**`
or `src/polka/PolkaApp*` file is touched; the saved book format does not change.

- [ ] Address and pin: a third door `src/polka/kitSample.ts` → `uikit/src/sample/thailand.data` and
      `uikit/src/sample/photos`, with its `scripts/check-polka-tree.mjs` and `.dependency-cruiser.cjs` door lines.
      The host is read from the kit's `BASE`; nothing of the data is copied into `src/` or `public/`.
- [ ] `public/_headers`: `connect-src` gains exactly the origin of `BASE`, nothing wider.
- [ ] An asset source reads a photo's bytes from that host at the width asked (`3840` is the largest file); a
      404, a network error or a read past the timeout is a typed failure (no throw).
- [ ] `openSampleBook()` → `{ ok: true } | { ok: false, code }` opens a book that belongs to no library: title
      `Thailand, summer 2026`, 280 × 210 mm, the 91 photos in the tray in the kit's order. It saves nothing
      anywhere: no library write, no lock, no active-id / leave-copy / IndexedDB row, autosave never arms.
- [ ] Reload ends the sample (Start shows). With test fixtures, `window.__photobooksSample.openSampleBook()`.
- **Browser check:** none (no UI). `e2e/polka-sample-gate.spec.ts` drives the hook with the host stubbed.

## Done when

- Unit: the door re-exports the kit's sample modules (no literal host in `src/`); `connect-src` adds exactly one
  origin, the one of `BASE` (test reads `public/_headers`); the source asks for the requested width and returns a
  typed failure on 404 / network / timeout; `openSampleBook` writes nothing (library storage, session state and
  leave-copy spies untouched, autosave never arms after an edit); the book has 91 photos in kit order, the title
  and 280 × 210.
- e2e `e2e/polka-sample-gate.spec.ts` (host stubbed by `page.route`, deploy CSP applied): 91 photos + title,
  `listLibraryBooks()` count unchanged, reload → no sample; the only request outside the origin goes to the
  pinned origin.
- `pnpm typecheck`, `pnpm test`, `pnpm deps`, `pnpm knip` green; stryker-diff at the gate on the changed files.
- The PR body has a "Security Review" section: origin, CSP diff, what is fetched, what is stored (nothing),
  failure modes.

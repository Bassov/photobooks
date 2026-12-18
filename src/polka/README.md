# Polka: the new interface tree

- Reads the kit in place through its doors: `kit.ts` (one `export *` per folder of `uikit/src/ui/`, folder order), `kitStart.ts` (Start's parts), `kitSample.ts` (the sample trip's data and addresses), `kitFrame.ts` / `kitBook.ts` (the editor's closed parts of `uikit/src/frame/`, `uikit/src/book/`; T6 keeps their closure out of the kit's demo), `kitFinish.ts` / `kitCover.ts` / `kitSettings.ts` (the closed parts of `uikit/src/finish/`, `uikit/src/cover/`, `uikit/src/settings/`; T6 too) and `kit.css` (kit fonts, tokens, type, base, in that order; imported once, first, by the tree's mount). `kitShelf.ts` (the Preview's parts of `uikit/src/shelf/`, `uikit/src/frame/Preview/`; empty until KH4; T6 too) is this tree's; the site has its own tree `src/shelf/` with its own door `src/shelf/kit.ts` + `kit.css`, and takes nothing from this one. `kitDesign.ts` (the closed parts of `uikit/src/design/`; T6 lets their closure reach `ui/`, `core/`, `design/` and the named `book/`, `frame/` parts only). `kitMasters.ts` (the closed parts of `uikit/src/masters/`; T6 lets their closure reach `ui/`, `core/`, `masters/`, the named `book/`, `frame/` parts and the `design/` modules `kitDesign.ts` names only).
- Every other file imports components from `./kit` (or `../kit`), never from `uikit/` by path.
- Own classes start with `po-`; kit classes (`pk-…`, state `is-…`) are used as the kit writes them. No Tailwind.
- CSS reads only tokens declared in `uikit/src/styles/tokens.css` (or `--pk-win-h`, or its own file).
- One size (D8): no `--ui-scale`, `--app-dvh|svh|vh|vw`, `zoom`, `uiScale`, `scaledOverlay*`.
- Book faces stay the book's (D9): no `--font-book`, `pk-book`, `Newsreader` here.
- No imports of `src/ui/` or `src/editor/*.tsx`; old trees never import this one.
- Checks: `pnpm check:polka-tree` (T1–T6) and `.dependency-cruiser.cjs`. More of the kit comes in by a wave's Spec, one door line at a time.
- To add a door line, edit `scripts/polka-tree.doors.json` (each door's `modules`, its T6 `allow`, its `heldBack` parts with why); do not read the script. Each T1/T6 finding ends in `; fix:` naming the key and entry to change.

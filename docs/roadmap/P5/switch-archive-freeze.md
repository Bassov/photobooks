# switch-archive-freeze

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item switch-archive-freeze
Status: done

Item SW1 of the redesign program's stage `switch` (Designer Spec `switch` §3 SW1, decisions D2, D3).
Freeze the old kit's build as a byte-for-byte copy under `uikit/next/public/archive/` and pin it with
checks. Nothing else moves: the old kit still serves at `/uikit/`, the new kit at `/uikit/next/`.

## Scope

- [ ] `pnpm uikit:build` on the base commit; copy `uikit/dist/**` except `uikit/dist/next/**` to
      `uikit/next/public/archive/` (56 files); move `uikit/PHOTO-CREDITS.md` in beside them.
- [ ] `scripts/kit-archive.files.mjs` (Spec: `.json`; a module so patch coverage counts it as run):
      `{ file, bytes, sha256 }` per file, 57 rows, sorted by `file`.
- [ ] `scripts/kit-archive.test.mjs`: exact file set, each size and sha256; `index.html` loads
      `./assets/kit.js` and `./assets/style.css`, no `src="/"` or `href="/"`.
- [ ] `e2e/kit-archive.spec.ts` at `/uikit/next/archive/`: index, `#/demo`, `#/feature/personal-site`,
      `#/guide`, the folder address; no response ≥ 400 and no page error in each.
- [ ] `uikit/README.md`: the credits file's new place.
- **Browser check:** `/uikit/next/archive/` opens the old kit's index (`h1` `UI kit`); its demo,
  feature and guide pages render with no failed request.

## Done when

- 57 files, 12,925,554 bytes under `uikit/next/public/archive/`; the four built hashes of Spec §2.2 match.
- `dist/uikit/next/archive/index.html` exists after `pnpm build`; `dist/uikit/index.html` keeps sha `bdbc215e…`.
- The vitest test and the 5 e2e tests pass; `pnpm format:check` and `pnpm lint` unchanged.

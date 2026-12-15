## Decisions

1. Each scenario is a one-line `Demo` over the existing `Site` / `Boxed` with `hold="noscript"` (as SH19); the
   glob in `scenarios/index.tsx` registers them, `rd-shelf.ts` lists their names after SH19.
2. SH28 takes two books of the hundred by value (`{ ...book, title }`) in one lazily built module-level array, so the
   `SiteMount` effect (keyed on `books`) runs once and the hundred is not planned at module load (the glob is eager).
   `Камчатка, август` replaces `New Zealand, south island` (2016, first of its year).
3. The `19 → one column, 20 → is-long` check needs 19 and 20 books with scripts off; the five SH files cannot hold
   them, so two hidden scenarios join the existing address-only page `shelf-limit` (no `rd-shelf.ts` edit there).
4. SH28's tick: Scotland is the kit's portrait (page 28 of 28), so its tick is the full 18 from the mark's top
   (18, 405.1); its foot stands where §6 puts SH22's tick 1 (409.1 + 14 = 423.1), by the first line.

## Touch-set & Test Plan

| File                                                              | Why                       |
| ----------------------------------------------------------------- | ------------------------- |
| `uikit/src/shelf/scenarios/personal-site/22-noscript-phone.tsx`   | SH22                      |
| `uikit/src/shelf/scenarios/personal-site/23-noscript-one.tsx`     | SH23                      |
| `uikit/src/shelf/scenarios/personal-site/24-noscript-hundred.tsx` | SH24                      |
| `uikit/src/shelf/scenarios/personal-site/25-noscript-none.tsx`    | SH25                      |
| `uikit/src/shelf/scenarios/personal-site/28-noscript-long.tsx`    | SH28                      |
| `uikit/src/shelf/scenarios/shelf-limit/04-nineteen-noscript.tsx`  | 19 books, hidden          |
| `uikit/src/shelf/scenarios/shelf-limit/05-twenty-noscript.tsx`    | 20 books, hidden          |
| `uikit/src/pages/rd-shelf.ts`                                     | the five names after SH19 |
| `e2e/kit-next-shelf-noscript.spec.ts`                             | KH6 checks                |

- Reuse: KH5's `noScriptMarkup`, `noscript.css`, the `hold: "noscript"` branch; `sets.first`.
- Tests: e2e only (scenarios are props; the markup's unit tests are KH5's `page.test.ts`). Paint: SH28's year and
  line two by `pixelsAt`.

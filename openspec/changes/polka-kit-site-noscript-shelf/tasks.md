## Implementation

- [x] 1. SH22, SH23, SH24, SH25, SH28 scenario files; their names in `rd-shelf.ts` after SH19
      (`e2e/kit-next-shelf-noscript.spec.ts` SH22–SH28 tests).
- [x] 2. Hidden `shelf-limit` scenarios `19 books, no script`, `20 books, no script` (the 19/20 test).
- [x] 3. `e2e/kit-next-shelf-noscript.spec.ts`: §2.4 SH22 and SH24 (columns, 25 rows, footer 1355.8, `scrollHeight`
      1419, wheel), SH23, SH25, SH28 (paint), 19/20, pointer, Tab ring, press, 844 × 390 footer.

## Manual test scenarios

1. `#/full/personal-site?scenario=No script, phone` at 1440 × 900: the phone page in a 390 × 844 box, eight rows.
2. `No script, 100 books`: four columns; the wheel scrolls the site's box to the footer.
3. `No script, long titles`: title 1 on two lines, its year after `dogs`, nothing cut.

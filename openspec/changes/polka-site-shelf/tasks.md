## Implementation

- [x] 1. Generalise M1's `measure` into a parts + viewport comparison of a kit scenario and `?books=<n>` (`formOf`,
      `sameForm`, `e2e/polka-site-shelf.spec.ts`).
- [x] 2. SH01–SH08 at 1440 × 900 (1, 8, 3, 6, 12, 30, 100 books; the map 399 × 22 at 1013, 53.8, ticks; the pointer
      over the map) — `S1/S2 SH02…SH07`, `S1 SH07 … the map`, `SH08`.
- [x] 3. LM01–LM03 (19 row, 20 long row, upright tablet strip from 9) and SH09–SH14 (390 × 844, 844 × 390,
      768 × 1024 against the kit's rects; 820 × 1180 asserted by form class only) — `S1/S2 LM01…SH14`,
      `SH13/SH14 … 820 × 1180`.
- [x] 4. BK01–BK03 poses; SH15 keys and the ring — `BK01–BK03`, the two `S3 SH15` tests.
- [x] 5. S4: Book3D within 40 px, wheel 1 px per px, no frame over 50 ms in a 3 s wheel run (perf lane) — `S4 …`.
- [x] 6. S5 SH18 + SH20 (held data and chrome font, real time); S6 credits / Made with Polka / localhost.
- [x] 7. If a row fails: fix it in `src/shelf/model/**` with a unit test — `Book.views` (`shelvedViewsOf`,
      `shelfData.test.ts`); SH20's paper in `src/shelf/site.css`.

## Manual test scenarios

1. `/shelf.html?books=100` at 1440 × 900: long row, map under the count, wheel moves the row.
2. `/shelf.html?books=0`: `No books on this shelf yet.`

`pnpm agent manual-qa` (dev server): both scenarios `expected editor-shell visible / observed missing`: the harness
waits for the app's editor shell, which `shelf.html` has not. Covered instead by the e2e walk in
`e2e/polka-site-shelf.spec.ts` (`S1/S2 SH07`, `S4 … wheel 1 px per px`, `S5 SH18`): pass.

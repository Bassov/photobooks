## Implementation

- [ ] 1. Generalise M1's `measure` into a parts + viewport comparison of a kit scenario and `?books=<n>`.
- [ ] 2. SH01–SH08 at 1440 × 900 (1, 8, 3, 6, 12, 30, 100 books; the map 399 × 22 at 1013, 53.8, ticks; the pointer
      over the map).
- [ ] 3. LM01–LM03 (19 row, 20 long row, upright tablet strip from 9) and SH09–SH14 (390 × 844, 844 × 390,
      768 × 1024 against the kit's rects; 820 × 1180 asserted by form class only).
- [ ] 4. BK01–BK03 poses; SH15 keys and the ring.
- [ ] 5. S4: Book3D within 40 px, wheel 1 px per px, no frame over 50 ms in a 3 s wheel run.
- [ ] 6. S5 SH18 + SH20 (held data and chrome font, real time); S6 credits / Made with Polka / localhost.
- [ ] 7. If a row fails: fix it in `src/shelf/model/**` with a unit test (or record a kit gap in the PR body).

## Manual test scenarios

1. `/shelf.html?books=100` at 1440 × 900: long row, map under the count, wheel moves the row.
2. `/shelf.html?books=0`: `No books on this shelf yet.`

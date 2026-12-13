## Implementation

- [x] 1. `SpreadBar` `layouts={null}`: no picker, no rule after it; `BookDemo` passes it when nothing fits (M262) —
      `e2e/kit-next-demo-book-r87-bar.spec.ts` M262.
- [x] 2. `book-making` note carries the 4.9 line (M263) — same spec, M263.
- [x] 3. `pasteboard-workspace` `Spread`, `Layouts open`, `crop-in-frame` on R1; crop-in-frame selects 06 (M265) —
      same spec, M265.
- [x] 4. Re-pin `kit-next-book-paper` PW01 and the crop-in-frame block of `kit-next-book-arrange-photo` on R1.

## Manual test scenarios

1. `#/full/pasteboard-workspace?scenario=Spread`: turn to 1–2: the bar reads `1–2 / 110`, a rule, `Shuffle` (off),
   a rule, `All layouts`; turn to 3–4: the layouts picker is back between two rules.
2. `#/feature/book-making`: the note's What ends with the 4.9 line.
3. `#/full/crop-in-frame?scenario=Photo selected`: 06 selected at Zoom 100, the tray `88 of 91 placed`.

Kit-only: agent manual-qa drives the production editor shell, not the kit; scenarios 1–3 are walked by
`e2e/kit-next-demo-book-r87-bar.spec.ts` with real clicks on the pager (OK 1, OK 2, OK 3; 9/9 passed locally).

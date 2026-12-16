# main-red-cover-g2

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item main-red-cover-g2
Status: done

`integration` on main 2a2485f is red in e2e shard 14/16 (run 49816402570, both attempts):
`e2e/polka-cover-designs.spec.ts:479` G2 "Dark colour: text under the pointer" reads `127,128,126` vs the kit's
`130,131,129` at `:495`, the bar's swatch ring (`swatchRing`, not the cover mark). Locally prod and kit paint the
same pixel at the same box (the near-black swatch at x 1147.5): the probe 3 px off a half-pixel box rounds onto the
2 px ring's anti-aliased edge, a blend of ink and surface that the CI raster tips by 3 levels on the kit's page.

## Scope

- [ ] `e2e/polka-cover-designs.spec.ts` `pixelLeftOf`: read the whole pixel centred `dx` px off the box (half a pixel
      back, as `pixelsAt` rounds to the nearest left edge), so the ring and mark reads land on the line's ink, not
      its anti-aliased edge. Tolerance and the compared colours unchanged; no skip, no retry.
- **Lane boundaries:** no `uikit/**`, no `src/**` (prod paints as the kit), the brief's off-limits files.
- **Done when:** `e2e/polka-cover-designs.spec.ts` passes with `--repeat-each=5`; the PR body names the cause and
  every `pixelLeftOf` caller.
- **Browser check:** the spec itself (it reads paint off the kit and the product).

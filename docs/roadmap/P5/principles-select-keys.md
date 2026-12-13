# principles-select-keys

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item principles-select-keys
Status: done

## Scope

Two defects from principles-tasks.md "New: two defects traced by reading (not reproduced)" (verified file sections 6 and 7). Owner rule for bugs found by hand: first an e2e that reproduces the bug, then the fix. Both were run on `origin/main` 2e107051 and are already gone: Delete under the cover was closed by the editor selection union (#1095, regression spec #1110), and tool keys in a drop-down were closed by the one `isTypingTarget` that counts `select` (#1087). This item adds the missing regression proof only.

- [ ] e2e: frames selected on spread 2, Cover (or Endpaper) row clicked, Delete → spread 2 keeps its frames, photos and paint (pixels at the selected frames' centres before = after)
- [ ] e2e: V / F / T / H pressed in the cover Title font select and in the Book settings Page size select → Select tool stays active, the key is not cancelled, focus stays in the select; out of the select the same key switches the tool
- **Browser check:** select two frames on spread 2, click Cover, press Delete, go back to spread 2: four frames with their photos. Focus Title font, press F: the tool stays Select.
- **Done when:** both e2e pass; the PR body says "not reproduced on 2e107051: closed by #<PR>" for each; no product source changes
- **Hard nos:** none of the lane-boundary paths in the brief (`frameGesture`, `cropGesture`, `galleryDrop*`, `src/polka/**`, `uikit/**`, `scripts/**`, …)

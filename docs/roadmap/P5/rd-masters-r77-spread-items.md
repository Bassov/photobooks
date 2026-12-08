# rd-masters-r77-spread-items

Tag: lite
Milestone: P5
Title: Bug: /next-roadmap-item rd-masters-r77-spread-items
Status: done

## Scope

Designer parity rd-masters p4, M243 `master-items` (kit only, `uikit/next/`): the spread in Design draws the items of
the master it takes from the shared book state (round 75), the spread's own changes on top, not a fixed list.

- [x] a. Master A's `Show on this master` off → `Done`: pages 7–8 draw no `7` / `8` (nothing painted where `7` stood).
- [x] b. A's right running head moved −40, 60 on the master moves the same on the spread; the head the spread moved stays.
- [x] c. A spread that takes B draws B's `Chapter title` tagged `B`, no numbers, the spread's own moved head untagged.
- [x] Designer decision: a change to an item its master no longer shows (`Page number, right` hidden while A's numbers
      are off) is not listed; it is kept and listed again once the master shows the item.
- [x] `e2e/kit-next-masters-r77-spread-items.spec.ts` (a, b, c by DOM boxes ±1 px and tags, a paint probe for a, the
      list's rows); the masters specs green, MI12's pin of the old `B` tag on A's right head moved.
- **Browser check:** `#/full/master-items` → `The list, a row under the pointer` → `Edit master` → numbers off → `Done`;
  `Master changed from the inspector`.

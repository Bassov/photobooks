# demo-master-list

Tag: feature
Milestone: P5
Title: Bug: /next-roadmap-item demo-master-list
Status: done

## Scope

- [ ] Kit `#/demo` › Design, nothing selected: the Spread panel's `Master` select lists every master of the book (`A Default`, `B Chapter opener`, then `None`) from the same list the Masters place and the tag menu use, not a hard-coded one.
- [ ] Choosing `B` applies it to the spread as the Whole-book tag menu does: the spread drops A's master items (running heads, page numbers) and takes B's grid; leaving Design, the Whole book's tag for the spread reads `B`; Design opens the spread on `B` again; choosing `A` brings A's items back.
- [ ] New `e2e/kit-next-demo-fix-master-list.spec.ts` (< 200 lines, 1440×900): the options read A, B and None with their names; `B` takes a master item's paint off the spread (clipped `locator.screenshot()`), the Whole book tag reads B; `A` brings it back. Unit test for the options builder.
- **Browser check:** `#/demo` › Design at 1440×900, nothing selected: open `Master`, see `A Default`, `B Chapter opener`, `None`; pick `B` (running heads go), Whole book (tag `B`), back to Design, pick `A` (heads back).

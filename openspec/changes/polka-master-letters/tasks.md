## Implementation

- [x] 1. `parent.letter?` in the schema (capitals only); `parentLetter`, `nextParentLetter` in `parentSpreads.ts` (`parentSpreads.letters.test.ts` "parentLetter / nextParentLetter").
- [x] 2. `addParent` options `name`, `letter` and `removeParent` `to: 'default'`; op fields in `applyBookOp.ts`; exports (`parentSpreads.letters.test.ts` "addParent …", "removeParent …").
- [x] 3. Property tests: old-form ops store no letter and keep the old shapes; `to` keeps the other letters ("old-tree ops (property)").

## Manual test scenarios

N/A: engine only, no UI; the old tree sends neither field.

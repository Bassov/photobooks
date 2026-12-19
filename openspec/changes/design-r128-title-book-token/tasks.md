## Implementation

- [ ] 1. `{bookTitle}` in `resolveTemplate` (+ schema comment), unit tests.
- [ ] 2. Polka `Title` part ⇄ `{bookTitle}` in `textModel.ts`, unit tests.
- [ ] 3. Masters: lone `{bookTitle}` is a running head (`changes.ts`, `itemsModel.ts`), unit tests.
- [ ] 4. e2e: `Title` on a frame named to a photo prints the book's title.

## Manual test scenarios

1. Design mode, a text frame whose `From photo` names a photo with its own title; insert `Title` from the text panel → the page shows the book's title, the field a `Title` chip.

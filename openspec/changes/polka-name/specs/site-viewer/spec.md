## MODIFIED Requirements

### Requirement: Bookcase home

The site home SHALL show the head name (`author`, else the site title), the lead (`intro`, else `Books by {author}.`, else none) and the bookcase: every published book once, as a link to its book page, on shelves laid out by the kit's shelf rules, in "Site Inter Display" on `#f4f3f0` (html, body and `theme-color`). With no books it SHALL say "No published books yet." and show no case.

#### Scenario: Home checkpoints

- **WHEN** the home opens at 1440 × 900
- **THEN** the name sits at x 24, y 20; the lead at x 141.33, y 104, 640 wide; the case at x 141.33, 1157.33 wide, 40 below the lead; every book is an `<a href>` to its book page

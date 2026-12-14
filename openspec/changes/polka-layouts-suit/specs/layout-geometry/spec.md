## MODIFIED Requirements

### Requirement: Slot aspect classes and best template

The system SHALL classify each template slot as portrait, landscape, or square from its frame geometry (square within 5% of 1:1), classify photos the same way from pixel size and EXIF orientation, and provide a pure best-template function that, given a spread and photo classes in order, returns the catalog id with the fewest class mismatches, then fewest empty slots; no photos yields one-per-page, ties go to catalog order (specific templates first), and too many photos yield `contact-5x4`. The list of layouts that suit SHALL be that ranking in order, the best template first, with layouts whose slots match within 1 % of the spread merged into the earlier; Shuffle SHALL give the next of that list after the current layout, wrapping, and the first when the current is not in it.

#### Scenario: Two portraits

- **WHEN** best template is requested for two portrait photos on a two-page spread
- **THEN** the result has two portrait slots and no empty slots

#### Scenario: Shuffle walks the list once

- **WHEN** Shuffle is pressed as many times as layouts suit, starting from the first
- **THEN** every suiting layout is shown once and the last press returns to the first

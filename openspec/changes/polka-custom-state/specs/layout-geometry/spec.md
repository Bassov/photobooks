## ADDED Requirements

### Requirement: A spread is its layout or custom

`isCustom(book, spreadId, saved?)` SHALL return true when the spread's own photo frames differ in count from its layout's slots, or when any photo frame's box (paired with the slot of the same index) is more than 0.5 mm from that slot on any side; a distance of exactly 0.5 mm MUST still read as the layout. Text frames MUST be ignored. The slots SHALL be the catalog geometry for a catalog template id and the saved slots scaled to the spread for a saved id found in `saved` with the spread's page count; a spread without a layout has zero slots, and a saved id not found MUST read as custom. An unknown spread MUST read as not custom.

#### Scenario: Half a millimetre is still the layout

- **WHEN** a photo frame of a laid-out spread is moved 0.5 mm, then 0.51 mm, to the right
- **THEN** the spread reads not custom, then custom

#### Scenario: Back on the layout

- **WHEN** a moved frame is moved back onto its slot
- **THEN** the spread reads not custom

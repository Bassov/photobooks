## MODIFIED Requirements

### Requirement: Text frame resolve and ops

A resolved text frame SHALL carry `text { text, styleId, align }` (defaults `caption` / `left`). Ops: `addTextFrame` (rejected under 10 × 4.5 mm; top `z`, empty static text; optional `styleId`, default `caption`; keeps `templateId`), `editText` (optional `fitHeightMm` grows `rect.height` only, capped at the paper bottom), `setTextStyle`, `setTextAlign` (never change `rect`); image frames and unchanged values are no-ops. Photo ops SHALL leave text frames unchanged.

#### Scenario: Grow on edit stops at the paper bottom

- **WHEN** `editText` on a text frame at y 280 mm, height 14 mm on a 300 mm-high spread passes `fitHeightMm` 40
- **THEN** the frame height becomes 20 mm, and `setTextStyle` afterwards leaves the rect unchanged

#### Scenario: Design's Text tool makes Body

- **WHEN** `addTextFrame` passes `styleId` `body` (Design's Text tool, click or drag)
- **THEN** the new frame's style is `body`; without `styleId` it is `caption`

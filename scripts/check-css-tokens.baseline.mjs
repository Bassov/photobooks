/**
 * Per-file ceilings for raw colours in chrome TS/TSX string literals
 * (`scripts/check-css-tokens.mjs`). A file may only go down: new raw colours
 * fail; when a count drops, lower its entry here. Files not listed allow 0.
 * @type {Readonly<Record<string, number>>}
 */
export const TS_COLOUR_BASELINE = {}

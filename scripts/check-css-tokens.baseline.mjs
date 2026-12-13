/**
 * Per-file ceilings for raw colours in chrome TS/TSX string literals
 * (`scripts/check-css-tokens.mjs`). A file may only go down: new raw colours
 * fail; when a count drops, lower its entry here. Files not listed allow 0.
 * @type {Readonly<Record<string, number>>}
 */
export const TS_COLOUR_BASELINE = {
  // Cover title ink handed to the cover painter (no token).
  'src/editor/BookTile.tsx': 1,
  // Frame look preview: default mat / stroke (book content) + a drop shadow.
  'src/editor/FrameLookSections.tsx': 3,
  // Alpha ink tints with no token.
  'src/editor/HostingSection.tsx': 2,
  'src/editor/HostingSetup.tsx': 3,
  // Off limits in this lane (craft-library-field-store).
  'src/editor/PrintPresetsSection.tsx': 2,
  'src/editor/PrintProfileDialog.tsx': 3,
  'src/editor/SiteSettingsSection.tsx': 2,
  // Cover title ink handed to the site preview (no token).
  'src/editor/SitePreview.tsx': 1,
  // Page background swatches (book content the user picks).
  'src/editor/SpreadSections.tsx': 6,
  // Exported JS colour constants used as inline-style values, plus the grid
  // and filmstrip alpha tints with no token.
  'src/editor/editorChromeTokens.ts': 19,
  // Kit error red (no prod token) and its ring.
  'src/editor/hostingStyles.ts': 2,
  // Library backdrop gradient start (no token).
  'src/editor/libraryScreenStyles.ts': 1,
  // Off limits (src/site/**): reader swipe-back shadow.
  'src/site/swipeBack.ts': 1,
}

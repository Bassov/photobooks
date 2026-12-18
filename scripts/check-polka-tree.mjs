#!/usr/bin/env node
/**
 * Keep the new interface tree `src/polka/` clean (Designer Spec rd-prod-w0 §3.5,
 * docs/design.md "How the product reads the kit"). One line per finding,
 * `file:line: rule (detail)`:
 *
 * - T1 door: `uikit/` is imported only by the doors; `kit.ts` holds exactly
 *   one `export *` per folder of `uikit/src/ui/`, in folder order;
 *   `kitStart.ts` one per folder of `uikit/src/start/` but `demo`,
 *   `scenarios`, in folder order, then `START_EXTRAS` (rd-prod-w1 §3);
 *   `kitSample.ts` one per `SAMPLE_MODULES` entry, in order (rd-prod-w1 §9);
 *   `kitFrame.ts`, `kitBook.ts` one per `FRAME_MODULES` / `BOOK_MODULES`
 *   entry, in order (rd-prod-w2 §3); `kitFinish.ts` one per
 *   `FINISH_MODULES` entry, in order (rd-prod-w6 §3); `kitCover.ts` one per
 *   `COVER_MODULES` entry, in order (rd-prod-w5 §3); `kitSettings.ts` one
 *   per `SETTINGS_MODULES` entry, in order (rd-prod-w7 §3); `kitShelf.ts`
 *   one per `KIT_SHELF_MODULES` entry (none until KH4, rd-prod-w8 §3);
 *   `kitDesign.ts` one per `DESIGN_MODULES` entry, in order (rd-prod-w3 §3);
 *   `kitMasters.ts` one per `MASTERS_MODULES` entry, in order (rd-prod-w4 §3);
 *   `kit.css` imports only the kit's fonts, tokens, type and base.
 *   The site's tree `src/shelf/` (rd-prod-w8 §2 R2) takes T1 and T2 too: its
 *   door `kit.ts` holds one line per `SHELF_MODULES` entry, in order, its
 *   `kit.css` imports only the kit's tokens, and no file of it imports
 *   `src/polka/`, `src/ui/` or `src/editor/`.
 * - T2 no Tailwind: no Tailwind / class helper packages or directives; every
 *   class in a `className` literal or a CSS class selector starts with
 *   `pk-`, `po-` or `is-` (`src/shelf/`: `ps-`, `pk-` or `is-`).
 * - T3 one size (D8): no interface size machinery.
 * - T4 tokens: CSS `var(--x)` reads a kit token, `--pk-win-h`, or a property
 *   declared in the same file.
 * - T5 book face (D9): no `--font-book`, `pk-book`, `Newsreader` outside the
 *   allow list (empty).
 * - T6 closed door: the import closure of every line of `kitFrame.ts` and
 *   `kitBook.ts` (type imports too) stays in `uikit/src/` `ui/`, `core/`,
 *   `frame/`, `book/`, `start/(FirstRun|SampleLine|Steps)/` (rd-prod-w2 §3);
 *   of every line of `kitFinish.ts` in `ui/`, `core/`, `finish/`,
 *   `frame/FinishButton/`, `settings/CutText/` (rd-prod-w6 §3); of every
 *   line of `kitCover.ts` in `ui/`, `core/`, `cover/`, `book/types`,
 *   `book/PhotoInFrame/`, `book/PhotoExtent/`, `book/SpreadPaper/Slot`,
 *   `book/CaptionField/`, `frame/PhotoBar/` (rd-prod-w5 §3); of every line
 *   of `kitSettings.ts` in `ui/`, `core/`, `settings/`, `frame/BackButton/`,
 *   `finish/CheckList/`, `finish/FailBlock/`, `finish/check` (rd-prod-w7
 *   §3); of every line of `src/shelf/kit.ts` in `shelf/site/`,
 *   `shelf/PreviewBook/preview`, `core/arrival`, `book/SpreadPaper/paperTone`,
 *   and of `kitShelf.ts` in those and `frame/Preview/` (rd-prod-w8 §3); of
 *   every line of `kitDesign.ts` in `ui/`, `core/`, `design/`, `book/types`,
 *   `book/place`, `book/PhotoInFrame/`, `book/PhotoExtent/`,
 *   `book/SpreadPaper/Slot`, `book/SpreadPaper/PaperBox`, `frame/Table/`
 *   (rd-prod-w3 §3); of every line of `kitMasters.ts` in `ui/`, `core/`,
 *   `masters/`, `book/types`, `book/Carried/`, `frame/ZoomItem/`,
 *   `frame/SizeButton/sizePopover` and the `design/` modules `kitDesign.ts`
 *   names (rd-prod-w4 §3); no closure holds a `demo/` or `scenarios/` file.
 *
 * Markdown files are not scanned (the tree's README names the rules).
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

export const TREE = 'src/polka'
export const KIT_TS = `${TREE}/kit.ts`
export const KIT_CSS = `${TREE}/kit.css`
export const KIT_CSS_IMPORTS = Object.freeze([
  '../../uikit/public/fonts/fonts.css',
  '../../uikit/src/styles/tokens.css',
  '../../uikit/src/styles/type.css',
  '../../uikit/src/styles/base.css',
])
/** The site's tree (Designer Spec rd-prod-w8 §2 R2): a bundle of its own, its door `kit.ts` + `kit.css`. */
export const SHELF_TREE = 'src/shelf'
export const SHELF_KIT_TS = `${SHELF_TREE}/kit.ts`
export const SHELF_KIT_CSS = `${SHELF_TREE}/kit.css`
export const SHELF_KIT_CSS_IMPORTS = Object.freeze([
  '../../uikit/src/styles/tokens.css',
])
export const SHELF_CLASS_PREFIXES = Object.freeze(['ps-', 'pk-', 'is-'])
/** Where a `src/shelf` file's relative import may not land (R2). */
const SHELF_DENY_RE = /^src\/(?:polka|ui|editor)(?:\/|$)/
/** Files that may name the kit's book face (D9: empty until a wave's Spec names a place). */
export const BOOK_FACE_ALLOW = Object.freeze([])
export const CLASS_PREFIXES = Object.freeze(['pk-', 'po-', 'is-'])
export const TAILWIND_PACKAGES = Object.freeze([
  'tailwindcss',
  'tailwind-merge',
  'class-variance-authority',
  'clsx',
])
/** A token the kit sets at run time (not in tokens.css). */
export const RUNTIME_TOKENS = Object.freeze(['--pk-win-h'])

const SCANNED = /\.(ts|tsx|mts|js|mjs|jsx|css)$/
const SPECIFIER_RE =
  /(?:\bfrom\s*|\bimport\s*\(?\s*|@import\s+(?:url\(\s*)?)(['"])([^'"\n]+)\1/g
const TW_DIRECTIVE_RE = /@(apply|tailwind|utility|theme)\b/g
const SIZE_CSS_RE = /--ui-scale\b|--app-(?:dvh|svh|vh|vw)\b|\bzoom\b/g
const SIZE_TS_RE =
  /--ui-scale\b|--app-(?:dvh|svh|vh|vw)\b|\buiScale\b|\bscaledOverlay\w*|\bzoom\s*:|\.zoom\b|['"`]zoom['"`]/g
const BOOK_FACE_RE = /--font-book\b|pk-book\b|Newsreader/g
const VAR_RE = /var\(\s*(--[\w-]+)/g
const DECL_RE = /(--[\w-]+)\s*:/g

/** @param {string} folder */
export const doorLine = (folder) =>
  `export * from '../../uikit/src/ui/${folder}/${folder}'`

/** The second door: Start's parts (Designer Spec rd-prod-w1 §3). */
export const KIT_START_TS = `${TREE}/kitStart.ts`
/** Folders of `uikit/src/start/` that stay the kit's own. */
export const START_CLOSED = Object.freeze(['demo', 'scenarios'])
/** Modules of `uikit/src/` the Start door opens after its folder lines, in this order. */
export const START_EXTRAS = Object.freeze([
  'start/BookTile/line',
  'start/BooksHead/sort',
  'start/BooksHead/search',
  'start/UnsupportedScreen/texts',
  'start/useFolderDrop',
  'start/float',
  'book/NoPhotosScreen/NoPhotosScreen',
])
/** @param {string} mod a module of `uikit/src/`, no extension */
const kitLine = (mod) => `export * from '../../uikit/src/${mod}'`
/** @param {string} folder */
export const startDoorLine = (folder) => kitLine(`start/${folder}/${folder}`)

/** The third door: the sample trip's data and addresses (Designer Spec rd-prod-w1 §9 P08a). */
export const KIT_SAMPLE_TS = `${TREE}/kitSample.ts`
/** Modules of `uikit/src/` the sample door opens, in this order. */
export const SAMPLE_MODULES = Object.freeze([
  'sample/thailand.data',
  'sample/photos',
])
/** The editor's doors (Designer Spec rd-prod-w2 §3): closed parts of `uikit/src/frame/`, `uikit/src/book/`. */
export const KIT_FRAME_TS = `${TREE}/kitFrame.ts`
export const KIT_BOOK_TS = `${TREE}/kitBook.ts`
/**
 * Modules of `uikit/src/` the frame door opens, in this order; each K item adds what it closed.
 * Closed but held back until they pass the product's `exactOptionalPropertyTypes`: Preview,
 * TrayLine. ShortcutsSheet's `react-aria` reaches the product as `ui/ToastRegion`'s does.
 */
export const FRAME_MODULES = Object.freeze([
  'frame/BookTitle/BookTitle',
  'frame/LeftOutLink/LeftOutLink',
  'frame/LeftOutPopover/LeftOutPopover',
  'frame/MoreMenu/MoreMenu',
  'frame/Table/Table',
  'frame/types',
  'frame/BackButton/BackButton',
  'frame/FinishButton/FinishButton',
  'frame/SavingWord/SavingWord',
  'frame/SizeButton/SizeButton',
  'frame/TopBar/HistoryButton',
  'frame/TopBar/TopBarView',
  'frame/EditorFrame/EditorFrame',
  'frame/SpreadBar/SpreadBar',
  'frame/ZoomItem/ZoomItem',
  'frame/PhotoBar/PhotoBar',
  'frame/PhotoBar/placePhotoBar',
  'frame/Tray/Tray',
  'frame/Tray/trayModel',
  'frame/Tray/trayFolder',
  'frame/ShortcutsSheet/shortcuts',
  'frame/ShortcutsSheet/ShortcutsSheet',
])
/**
 * Modules of `uikit/src/` the book door opens, in this order; each K item adds what it closed.
 * Held back for `exactOptionalPropertyTypes`: TileCross, TrayNotice.
 */
export const BOOK_MODULES = Object.freeze([
  'book/DropWord/DropWord',
  'book/InsertLine/InsertLine',
  'book/Carried/Carried',
  'book/PageDrop/PageDrop',
  'book/MissRow/MissRow',
  'book/MissingReview/MissingReview',
  'book/RemovePhotosDialog/RemovePhotosDialog',
  'book/SpreadMenu/SpreadMenu',
  'book/TemplateCell/TemplateCell',
  'book/LayoutsSheet/LayoutsSheet',
  'book/LayoutsSheet/sheet',
  'book/LayoutsSheet/words',
  'book/Making/Making',
  'book/Making/timing',
  'book/SpreadPaper/PaperBox',
  'book/SpreadPaper/Slot',
  'book/SpreadOnTable/OnTable',
  'book/CaptionField/CaptionField',
  'book/Flatplan/Plan',
  'book/Flatplan/take',
])
/** The Finish door (Designer Spec rd-prod-w6 §3 KF0): closed parts of `uikit/src/finish/`. */
export const KIT_FINISH_TS = `${TREE}/kitFinish.ts`
/**
 * Modules of `uikit/src/` the Finish door opens, in this order; each KF item adds what it closed.
 * Held back until they pass the product's `exactOptionalPropertyTypes` (KF2's cards and their
 * `Cards/shared`): PdfCardView, PublishCardView, SiteCardView.
 */
export const FINISH_MODULES = Object.freeze([
  'finish/CopyLine/CopyLine',
  'finish/FailBlock/FailBlock',
  'finish/FinishSheet/FinishSheet',
  'finish/OutcomeCard/OutcomeCard',
  'finish/ResultFoot/ResultFoot',
  'finish/FinishSheet/grow',
  'finish/BookSide/BookSide',
  'finish/CheckList/CheckList',
  'finish/PdfOptions/PdfOptions',
  'finish/RunBlock/RunBlock',
  'finish/words',
  'finish/check',
  'finish/options',
  'finish/run',
  'finish/cards',
  'finish/hidden',
  'finish/FinishSheet/useGrow',
])
/**
 * Named re-export lines the Finish door holds after its module lines, in this order: each
 * settles a name two `export *` lines both export (TS2308). `CheckList` is the part; the
 * check's own `CheckList` type goes through as `CheckState`.
 */
export const FINISH_PICKS = Object.freeze([
  "export { CheckList } from '../../uikit/src/finish/CheckList/CheckList'",
  "export type { CheckList as CheckState } from '../../uikit/src/finish/check'",
])
/** Doors that hold named re-export lines after their module lines, each with its lines (T1). */
const DOOR_PICKS = Object.freeze({ [KIT_FINISH_TS]: FINISH_PICKS })
/** The Cover door (Designer Spec rd-prod-w5 §3 KC0): closed parts of `uikit/src/cover/`. */
export const KIT_COVER_TS = `${TREE}/kitCover.ts`
/**
 * Modules of `uikit/src/` the Cover door opens, in this order; each KC item adds what it closed.
 * Held back of KC2 (#1182), with all three on the door: the app's strict tsc refuses
 * `CoverSetView` and the `PhotoInFrame`, `PhotoBar` closure, and T6 refuses
 * `CoverPhotoView` (it reaches `book/SpreadPaper/paperSrc`); so CoverFaceView,
 * CoverSetView, CoverPhotoView wait for a KC item that fixes them.
 * P34a opens the face, the set and the bar (type-only fixes in the kit) with their
 * rules: the cover's types, designs, shop and the font list's words.
 * `CoverPhotoView` stays held back (T6, paperSrc).
 */
export const COVER_MODULES = Object.freeze([
  'cover/BarSwitch/BarSwitch',
  'cover/TableNote/TableNote',
  'cover/BookSettings/WarnBlock',
  'cover/BookSettings/parts',
  'cover/CoverSet/layout',
  'cover/CoverPhoto/slot',
  'cover/SpineField/Spine',
  'cover/SpineField/SpineField',
  'cover/CoverText/CoverText',
  'cover/BookSettings/BookSettingsView',
  'cover/settings',
  'cover/types',
  'cover/designs',
  'cover/shop',
  'cover/fontWords',
  'cover/CoverFace/CoverFaceView',
  'cover/CoverSet/CoverSetView',
  'cover/CoverBar/CoverBarView',
])
/** The Settings door (Designer Spec rd-prod-w7 §3 KS0): closed parts of `uikit/src/settings/`. */
export const KIT_SETTINGS_TS = `${TREE}/kitSettings.ts`
/** Modules of `uikit/src/` the Settings door opens, in this order; each KS item adds what it closed. */
export const SETTINGS_MODULES = Object.freeze([
  'settings/CopyBlock/CopyBlock',
  'settings/CutText/CutText',
  'settings/FormFoot/FormFoot',
  'settings/ReadRows/ReadRows',
  'settings/SettingsBar/SettingsBar',
  'settings/SettingsCard/SettingsCard',
  'settings/SettingsRows/SettingsRows',
  'settings/SetupRun/SetupRun',
  'settings/Library/LibraryRows',
  'settings/SectionList/SectionList',
  'settings/SettingsPage/SettingsPage',
  'settings/words',
  'settings/Site/SiteFields',
  'settings/ShopList/ShopList',
  'settings/shops',
  'settings/shopRules',
  'settings/Hosting/KeysWayView',
  'settings/ShopCard/ShopCard',
  'settings/hosting',
  'settings/HelpCard/HelpCard',
  'settings/KeptKey/KeptKey',
  'settings/Hosting/SetupWayView',
])
/** The polka tree's Shelf door (Designer Spec rd-prod-w8 §3): the Preview's parts, from KH4. */
export const KIT_SHELF_TS = `${TREE}/kitShelf.ts`
/** Modules of `uikit/src/` the polka tree's Shelf door opens, in this order (rd-prod-w8 §3, P50a). */
export const KIT_SHELF_MODULES = Object.freeze([
  'frame/Preview/Preview',
  'shelf/PreviewBook/preview',
])
/** Modules of `uikit/src/` the site's door `src/shelf/kit.ts` opens, in this order; each KH item adds what it closed. */
export const SHELF_MODULES = Object.freeze([
  'shelf/site/arrive',
  'shelf/site/book3d',
  'shelf/site/brand',
  'shelf/site/engine',
  'shelf/site/fullscreen',
  'shelf/site/map',
  'shelf/site/page',
  'shelf/site/play',
  'shelf/site/reader',
  'shelf/site/reading',
  'shelf/site/root',
  'shelf/site/row',
  'shelf/site/shelf',
  'shelf/site/toast',
  'shelf/site/zoom',
])
/** The Design door (Designer Spec rd-prod-w3 §3 KD0): closed parts of `uikit/src/design/`. */
export const KIT_DESIGN_TS = `${TREE}/kitDesign.ts`
/** Modules of `uikit/src/` the Design door opens, in this order; each KD item adds what it closed. */
export const DESIGN_MODULES = Object.freeze([
  'design/Inspector/MasterSection',
  'design/Inspector/master',
  'design/MasterItem/MasterItem',
  'design/MasterItem/live',
  'design/SaveStyleDialog/SaveStyleDialog',
  'design/SnapLabel/SnapLabel',
  'design/SnapLine/SnapLine',
  'design/DesignSurface/Layers',
  'design/DesignSurface/DesignTable',
  'design/types',
  'design/turn',
  'design/typing',
  'design/GridUnder/GridUnder',
  'design/TextFrame/hidden',
  'design/TextFrame/caretAt',
  'design/TextFrame/pickRows',
  'design/TextFrame/TextMarks',
  'design/TextFrame/TextFrame',
  'design/Inspector/grid',
  'design/Inspector/GridSection',
  'design/Inspector/BackgroundSection',
  'design/Inspector/values',
  'design/Inspector/FrameSection',
  'design/Inspector/CaptionSection',
  'design/Inspector/SeveralSections',
  'design/CarriedCopy/CarriedCopy',
  'design/Inspector/Inspector',
  'design/Inspector/limits',
  'design/GuideLine/GuideLine',
  'design/Rulers/Rulers',
  'design/Inspector/TextSection',
  'design/Inspector/styles',
  'design/FrameMenu/FrameMenu',
  'design/FrameMenu/rows',
])
/** Where the editor doors' closure may go, below `uikit/src/`. */
const EDITOR_ALLOW_RE =
  /^uikit\/src\/(?:ui|core|frame|book|start\/(?:FirstRun|SampleLine|Steps))\//
/** Where the Cover door's closure may go, below `uikit/src/`: folders end in `/`, modules in `.`. */
const COVER_ALLOW_RE =
  /^uikit\/src\/(?:(?:ui|core|cover|book\/PhotoInFrame|book\/PhotoExtent|book\/CaptionField|frame\/PhotoBar)\/|(?:book\/types|book\/SpreadPaper\/Slot)\.)/
/** Where the Settings door's closure may go, below `uikit/src/`: folders end in `/`, modules in `.`. */
const SETTINGS_ALLOW_RE =
  /^uikit\/src\/(?:(?:ui|core|settings|frame\/BackButton|finish\/CheckList|finish\/FailBlock)\/|finish\/check\.)/
/** Where the site's door's closure may go, below `uikit/src/`: folders end in `/`, modules in `.`. */
const SHELF_ALLOW_RE =
  /^uikit\/src\/(?:shelf\/site\/|(?:shelf\/PreviewBook\/preview|core\/arrival|book\/SpreadPaper\/paperTone)\.)/
/** Where the polka tree's Shelf door's closure may go: the site's parts and `frame/Preview/`. */
const KIT_SHELF_ALLOW_RE =
  /^uikit\/src\/(?:(?:ui|shelf\/site|frame\/Preview)\/|(?:shelf\/PreviewBook\/preview|core\/arrival|book\/SpreadPaper\/paperTone|cover\/tone)\.)/
/**
 * Where a closed door's closure may go: whole folders and single modules (any extension) below `uikit/src/`.
 * @param {readonly string[]} folders
 * @param {readonly string[]} modules
 */
function allowBelowKit(folders, modules) {
  return new RegExp(
    `^uikit/src/(?:(?:${folders.join('|')})/|(?:${modules.join('|')})\\.)`,
  )
}
/** The Design door's closure, as the Spec lists it (rd-prod-w3 §3): folders, then modules. */
const DESIGN_ALLOW_FOLDERS = Object.freeze([
  'ui',
  'core',
  'design',
  'book/PhotoInFrame',
  'book/PhotoExtent',
  'frame/Table',
])
const DESIGN_ALLOW_MODULES = Object.freeze([
  'book/types',
  'book/place',
  'book/SpreadPaper/Slot',
  'book/SpreadPaper/PaperBox',
  'book/SpreadPaper/PaperText',
])
/** Stylesheets alone (not their modules): the paper's, the master item's type and place (rd-prod-w4 KM4). */
const DESIGN_ALLOW_SHEETS = Object.freeze(['book/SpreadPaper/SpreadPaper.css'])
const DESIGN_ALLOW_RE = new RegExp(
  `${allowBelowKit(DESIGN_ALLOW_FOLDERS, DESIGN_ALLOW_MODULES).source}|^uikit/src/(?:${DESIGN_ALLOW_SHEETS.map((s) => s.replaceAll('.', '\\.')).join('|')})$`,
)
/** The Masters door (Designer Spec rd-prod-w4 §3 KM0): closed parts of `uikit/src/masters/`. */
export const KIT_MASTERS_TS = `${TREE}/kitMasters.ts`
/** Modules of `uikit/src/` the Masters door opens, in this order; each KM item adds what it closed. */
export const MASTERS_MODULES = Object.freeze([
  'masters/CarriedMaster/useMasterCarry',
  'masters/EditBand/EditBand',
  // the master's page (rd-prod-w4 §7 P32a)
  'masters/MasterSurface/MasterBar',
  'masters/MasterMenu/MasterMenu',
  'masters/NameInPlace/NameInPlace',
  'masters/changeWord',
  'masters/words',
  'masters/types',
  'masters/MasterTagButton/MasterTagButton',
  'masters/TagMenu/TagMenu',
  'masters/MasterPaper/MasterPaper',
  'masters/MastersRow/MastersRow',
  'masters/CarriedMaster/CarriedMaster',
  'masters/MasterSurface/insets',
])
/**
 * Parts of `uikit/src/masters/` KM0 to KM4 made door-ready that the door holds back, each with why;
 * a KM item that fixes one moves it to `MASTERS_MODULES`.
 */
export const MASTERS_HELD_BACK = Object.freeze({
  'masters/MasterInspector/MasterInspector':
    "app strict tsc: its NumberField `unit` under 'exactOptionalPropertyTypes'",
  'masters/ItemMenu/ItemMenu':
    "app strict tsc: its `keys` prop under 'exactOptionalPropertyTypes'",
  'masters/MasterInspector/MasterTextPanel':
    'T6: design/Inspector/ (FrameSection, Inspector, TextSection, order, styles, values, limits), book/SpreadPaper/Slot',
  'masters/ChangedPanel/ChangedPanel':
    'T6: design/Inspector/ (Inspector, TextSection, values, limits), book/SpreadPaper/Slot',
})
/** The Masters door's closure, as the Spec lists it (rd-prod-w4 §3): folders, then modules. */
const MASTERS_ALLOW_FOLDERS = Object.freeze([
  'ui',
  'core',
  'masters',
  'book/Carried',
  'frame/ZoomItem',
  // `ZoomItem`'s camera (P32a's `MasterBar`): the Design door opens the same folder
  'frame/Table',
])
/** Sheets the Masters door's parts load: the Design door's, and `MasterBar`'s bar look (no module of SpreadBar). */
const MASTERS_ALLOW_SHEETS = Object.freeze([
  ...DESIGN_ALLOW_SHEETS,
  'frame/SpreadBar/SpreadBar.css',
])
/** Single modules, and the `design/` modules `kitDesign.ts` names. */
const MASTERS_ALLOW_MODULES = Object.freeze([
  'book/types',
  'frame/SizeButton/sizePopover',
  // the paper's type under `design/TextFrame/TextFrame` (rd-prod-w4 §3 deviation, no `demo/` in it)
  'book/place',
  'book/SpreadPaper/PaperText',
  ...DESIGN_MODULES,
])
const MASTERS_ALLOW_RE = new RegExp(
  `${allowBelowKit(MASTERS_ALLOW_FOLDERS, MASTERS_ALLOW_MODULES).source}|^uikit/src/(?:${MASTERS_ALLOW_SHEETS.map((s) => s.replaceAll('.', '\\.')).join('|')})$`,
)
/**
 * Doors whose lines' import closure stays in the kit's closed parts (T6), each
 * with where its closure may go below `uikit/src/` (no `demo/`, `scenarios/` anywhere).
 */
const CLOSED_ALLOW = Object.freeze({
  [KIT_FRAME_TS]: EDITOR_ALLOW_RE,
  [KIT_BOOK_TS]: EDITOR_ALLOW_RE,
  [KIT_FINISH_TS]:
    /^uikit\/src\/(?:ui|core|finish|frame\/FinishButton|settings\/CutText)\//,
  [KIT_COVER_TS]: COVER_ALLOW_RE,
  [KIT_SETTINGS_TS]: SETTINGS_ALLOW_RE,
  [KIT_SHELF_TS]: KIT_SHELF_ALLOW_RE,
  [SHELF_KIT_TS]: SHELF_ALLOW_RE,
  [KIT_DESIGN_TS]: DESIGN_ALLOW_RE,
  [KIT_MASTERS_TS]: MASTERS_ALLOW_RE,
})
export const CLOSED_DOORS = Object.freeze(Object.keys(CLOSED_ALLOW))
const CLOSED_DENY_RE = /(?:^|\/)(?:demo|scenarios)\//

/** Doors that hold one line per listed module of `uikit/src/`, each with its list (T1). */
const MODULE_DOORS = Object.freeze({
  [KIT_SAMPLE_TS]: SAMPLE_MODULES,
  [KIT_FRAME_TS]: FRAME_MODULES,
  [KIT_BOOK_TS]: BOOK_MODULES,
  [KIT_FINISH_TS]: FINISH_MODULES,
  [KIT_COVER_TS]: COVER_MODULES,
  [KIT_SETTINGS_TS]: SETTINGS_MODULES,
  [KIT_SHELF_TS]: KIT_SHELF_MODULES,
  [SHELF_KIT_TS]: SHELF_MODULES,
  [KIT_DESIGN_TS]: DESIGN_MODULES,
  [KIT_MASTERS_TS]: MASTERS_MODULES,
})
const LISTED = Object.keys(MODULE_DOORS)
/** Every door: the files that may import `uikit/` (besides the `kit.css` files). */
export const DOORS = Object.freeze([KIT_TS, KIT_START_TS, ...LISTED])
/** Each tree's stylesheet door with the kit sheets it may import. */
const CSS_DOORS = Object.freeze({
  [KIT_CSS]: KIT_CSS_IMPORTS,
  [SHELF_KIT_CSS]: SHELF_KIT_CSS_IMPORTS,
})

/**
 * The lines a door holds, in order, each with what a missing one is named.
 * @param {string} rel
 * @param {TreeContext} ctx
 * @returns {{ line: string, name: string }[] | null}
 */
function doorEntries(rel, ctx) {
  if (rel === KIT_TS) {
    return ctx.uiFolders.map((f) => ({
      line: doorLine(f),
      name: `uikit/src/ui/${f}`,
    }))
  }
  if (rel === KIT_START_TS) {
    return [
      ...ctx.startFolders.map((f) => ({
        line: startDoorLine(f),
        name: `uikit/src/start/${f}`,
      })),
      ...START_EXTRAS.map((m) => ({
        line: kitLine(m),
        name: `uikit/src/${m}`,
      })),
    ]
  }
  /** @type {readonly string[] | undefined} */
  const modules = /** @type {Record<string, readonly string[]>} */ (
    MODULE_DOORS
  )[rel]
  if (!modules) return null
  /** @type {readonly string[]} */
  const picks =
    /** @type {Record<string, readonly string[]>} */ (DOOR_PICKS)[rel] ?? []
  return [
    ...modules.map((m) => ({ line: kitLine(m), name: `uikit/src/${m}` })),
    ...picks.map((line) => ({ line, name: line })),
  ]
}

const RESOLVE_SUFFIXES = Object.freeze([
  '',
  '.ts',
  '.tsx',
  '.d.ts',
  '/index.ts',
  '/index.tsx',
])

/**
 * The file a relative specifier names, repo-relative; null when none.
 * @param {string} root
 * @param {string} fromRel
 * @param {string} spec
 */
function resolveRelative(root, fromRel, spec) {
  const base = path.posix.join(
    path.posix.dirname(fromRel),
    spec.replace(/[?#].*$/, ''),
  )
  for (const s of RESOLVE_SUFFIXES) {
    const abs = path.join(root, base + s)
    if (fs.existsSync(abs) && fs.statSync(abs).isFile()) return base + s
  }
  return null
}

/**
 * The import closure of one module (type imports, `export … from`,
 * `import()` and CSS `@import` too; packages are left out), repo-relative,
 * in visit order; a specifier that names no file is listed as `?<spec>`.
 * @param {string} root
 * @param {string} startRel
 * @returns {string[]}
 */
export function importClosure(root, startRel) {
  const seen = new Set([startRel])
  const queue = [startRel]
  while (queue.length > 0) {
    const rel = /** @type {string} */ (queue.shift())
    if (!SCANNED.test(rel)) continue
    const text = fs.readFileSync(path.join(root, rel), 'utf8')
    for (const m of text.matchAll(SPECIFIER_RE)) {
      const spec = m[2]
      if (!spec.startsWith('.')) continue
      const next = resolveRelative(root, rel, spec) ?? `?${spec} in ${rel}`
      if (seen.has(next)) continue
      seen.add(next)
      if (!next.startsWith('?')) queue.push(next)
    }
  }
  return [...seen]
}

/**
 * T6 closed door: every line of a closed door reaches only the kit's closed
 * parts. One finding per line, naming the first file it should not reach.
 * @param {string} root
 * @param {string} rel
 * @param {string} text
 * @returns {Finding[]}
 */
export function checkClosedDoor(root, rel, text) {
  /** @type {Finding[]} */
  const out = []
  /** @type {RegExp | undefined} a door not named in `CLOSED_ALLOW` allows nothing */
  const allow = /** @type {Record<string, RegExp>} */ (CLOSED_ALLOW)[rel]
  text.split('\n').forEach((line, i) => {
    const m = /^export \* from '([^']+)'$/.exec(line.trim())
    if (!m) return
    const start = resolveRelative(root, rel, m[1])
    const closure = start ? importClosure(root, start) : [`?${m[1]}`]
    const bad = closure.find(
      (f) => f.startsWith('?') || CLOSED_DENY_RE.test(f) || !allow?.test(f),
    )
    if (bad) {
      out.push({
        file: rel,
        line: i + 1,
        rule: 'T6 closed door',
        detail: `${m[1]} reaches ${bad}`,
      })
    }
  })
  return out
}

/**
 * @param {string} text
 * @param {number} index
 */
function lineAt(text, index) {
  let line = 1
  for (let i = 0; i < index; i++) if (text.charCodeAt(i) === 10) line++
  return line
}

/** Blank CSS comments, keeping offsets and newlines. @param {string} css */
function blankCssComments(css) {
  return css.replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, ' '))
}

/** @param {readonly string[]} prefixes @param {string} token */
const goodClass = (prefixes, token) => prefixes.some((p) => token.startsWith(p))

/**
 * Classes of a class string; a token holding a `${…}` hole is decided at run
 * time unless its static start is already a good prefix.
 * @param {readonly string[]} prefixes
 * @param {string} s
 */
function badClasses(prefixes, s) {
  return s
    .split(/\s+/)
    .filter(
      (t) => t !== '' && !t.startsWith('\u0000') && !goodClass(prefixes, t),
    )
}

/**
 * String literals of a `className={…}` expression: quoted strings and the
 * static parts of template literals (holes become `\u0000`, their own strings
 * are collected too).
 * @param {string} expr
 * @returns {string[]}
 */
function classStrings(expr) {
  /** @type {string[]} */
  const out = []
  for (let i = 0; i < expr.length; i++) {
    const q = expr[i]
    if (q === "'" || q === '"') {
      const end = expr.indexOf(q, i + 1)
      if (end < 0) break
      out.push(expr.slice(i + 1, end))
      i = end
    } else if (q === '`') {
      let s = ''
      let j = i + 1
      for (; j < expr.length && expr[j] !== '`'; j++) {
        if (expr[j] === '$' && expr[j + 1] === '{') {
          let depth = 1
          let k = j + 2
          for (; k < expr.length && depth > 0; k++) {
            if (expr[k] === '{') depth++
            else if (expr[k] === '}') depth--
          }
          out.push(...classStrings(expr.slice(j + 2, k - 1)))
          s += '\u0000'
          j = k - 1
        } else s += expr[j]
      }
      out.push(s)
      i = j
    }
  }
  return out
}

/**
 * @param {readonly string[]} prefixes
 * @param {string} text
 * @param {(index: number, detail: string) => void} report
 */
function scanClassNames(prefixes, text, report) {
  const re = /\bclassName\s*=\s*/g
  for (let m = re.exec(text); m; m = re.exec(text)) {
    const start = re.lastIndex
    const c = text[start]
    /** @type {string[]} */
    let strings = []
    if (c === '"' || c === "'") {
      const end = text.indexOf(c, start + 1)
      strings = [text.slice(start + 1, end < 0 ? text.length : end)]
    } else if (c === '{') {
      let depth = 1
      let k = start + 1
      for (; k < text.length && depth > 0; k++) {
        if (text[k] === '{') depth++
        else if (text[k] === '}') depth--
      }
      strings = classStrings(text.slice(start + 1, k - 1))
    }
    for (const s of strings) {
      for (const bad of badClasses(prefixes, s)) report(m.index, `class ${bad}`)
    }
  }
}

/**
 * Class selectors in CSS: every class name in a rule's prelude (the text
 * before `{` that is not an at-rule).
 * @param {readonly string[]} prefixes
 * @param {string} css comments blanked
 * @param {(index: number, detail: string) => void} report
 */
function scanCssSelectors(prefixes, css, report) {
  const noStrings = css.replace(/(['"])(?:(?!\1)[^\\\n]|\\.)*\1/g, (s) =>
    s.replace(/[^\n]/g, ' '),
  )
  let from = 0
  for (let i = 0; i < noStrings.length; i++) {
    const ch = noStrings[i]
    if (ch === ';' || ch === '}') from = i + 1
    else if (ch === '{') {
      const prelude = noStrings.slice(from, i)
      if (!prelude.trim().startsWith('@')) {
        const re = /\.(-?[_a-zA-Z][\w-]*)/g
        for (let m = re.exec(prelude); m; m = re.exec(prelude)) {
          if (!goodClass(prefixes, m[1]))
            report(from + m.index, `selector .${m[1]}`)
        }
      }
      from = i + 1
    }
  }
}

/**
 * @typedef {{ uiFolders: readonly string[], startFolders: readonly string[], kitTokens: ReadonlySet<string> }} TreeContext
 * @typedef {{ file: string, line: number, rule: string, detail: string }} Finding
 */

/**
 * Findings for one file of the tree.
 * @param {string} rel repo-relative path, `/` separators
 * @param {string} text
 * @param {TreeContext} ctx
 * @returns {Finding[]}
 */
export function checkPolkaFile(rel, text, ctx) {
  /** @type {Finding[]} */
  const out = []
  if (!SCANNED.test(rel)) return out
  const shelf = rel.startsWith(`${SHELF_TREE}/`)
  const isCss = rel.endsWith('.css')
  const src = isCss ? blankCssComments(text) : text
  /** @param {string} rule @returns {(index: number, detail: string) => void} */
  const at = (rule) => (index, detail) =>
    out.push({ file: rel, line: lineAt(src, index), rule, detail })

  // T1 door + T2 packages: every import specifier
  for (let m = SPECIFIER_RE.exec(src); m; m = SPECIFIER_RE.exec(src)) {
    const spec = m[2]
    if (spec.includes('uikit/')) {
      const allowed =
        DOORS.includes(rel) ||
        /** @type {Record<string, readonly string[]>} */ (CSS_DOORS)[
          rel
        ]?.includes(spec)
      if (!allowed) at('T1 door')(m.index, spec)
    }
    if (
      shelf &&
      spec.startsWith('.') &&
      SHELF_DENY_RE.test(path.posix.join(path.posix.dirname(rel), spec))
    ) {
      at('T1 door')(m.index, `${spec} leaves the shelf tree`)
    }
    if (TAILWIND_PACKAGES.some((p) => spec === p || spec.startsWith(`${p}/`))) {
      at('T2 no Tailwind')(m.index, spec)
    }
  }
  SPECIFIER_RE.lastIndex = 0

  const entries = doorEntries(rel, ctx)
  if (entries) {
    const expected = entries.map((e) => e.line)
    const lines = text.split('\n')
    const seen = []
    const present = new Set(lines.map((l) => l.trim()))
    lines.forEach((line, i) => {
      const l = line.trim()
      if (l === '') return
      if (!expected.includes(l)) {
        out.push({
          file: rel,
          line: i + 1,
          rule: 'T1 door',
          detail: `not a door line: ${l}`,
        })
      } else if (seen.includes(l)) {
        out.push({
          file: rel,
          line: i + 1,
          rule: 'T1 door',
          detail: `twice: ${l}`,
        })
      } else {
        // the next door line the file holds (a missing one is reported once, below)
        const want = expected.filter(
          (e) => !seen.includes(e) && present.has(e),
        )[0]
        if (l !== want) {
          out.push({
            file: rel,
            line: i + 1,
            rule: 'T1 door',
            detail: `out of folder order: ${l}`,
          })
        }
        seen.push(l)
      }
    })
    for (const e of entries) {
      if (!seen.includes(e.line)) {
        out.push({
          file: rel,
          line: 1,
          rule: 'T1 door',
          detail: `no line for ${e.name}`,
        })
      }
    }
  }

  // T2 no Tailwind: directives, class names
  const prefixes = shelf ? SHELF_CLASS_PREFIXES : CLASS_PREFIXES
  if (isCss) {
    for (let m = TW_DIRECTIVE_RE.exec(src); m; m = TW_DIRECTIVE_RE.exec(src)) {
      at('T2 no Tailwind')(m.index, m[0])
    }
    TW_DIRECTIVE_RE.lastIndex = 0
    scanCssSelectors(prefixes, src, at('T2 no Tailwind'))
  } else {
    scanClassNames(prefixes, src, at('T2 no Tailwind'))
  }
  // T3–T5 are the polka tree's (Designer Spec rd-prod-w8 §3)
  if (shelf) return out

  // T3 one size
  const sizeRe = isCss ? SIZE_CSS_RE : SIZE_TS_RE
  for (let m = sizeRe.exec(src); m; m = sizeRe.exec(src)) {
    at('T3 one size')(m.index, m[0])
  }
  sizeRe.lastIndex = 0

  // T4 tokens
  if (isCss) {
    const own = new Set()
    for (let m = DECL_RE.exec(src); m; m = DECL_RE.exec(src)) own.add(m[1])
    DECL_RE.lastIndex = 0
    for (let m = VAR_RE.exec(src); m; m = VAR_RE.exec(src)) {
      const name = m[1]
      if (
        !ctx.kitTokens.has(name) &&
        !RUNTIME_TOKENS.includes(name) &&
        !own.has(name)
      ) {
        at('T4 tokens')(m.index, name)
      }
    }
    VAR_RE.lastIndex = 0
  }

  // T5 book face
  if (!BOOK_FACE_ALLOW.includes(rel)) {
    for (let m = BOOK_FACE_RE.exec(src); m; m = BOOK_FACE_RE.exec(src)) {
      at('T5 book face')(m.index, m[0])
    }
    BOOK_FACE_RE.lastIndex = 0
  }
  return out
}

/**
 * Folders of `uikit/src/ui/` in folder (code unit) order.
 * @param {string} root
 */
export function readUiFolders(root) {
  return readFolders(path.join(root, 'uikit', 'src', 'ui'))
}

/**
 * Folders of `uikit/src/start/` but `demo` and `scenarios`, in folder order;
 * none when the kit has no Start.
 * @param {string} root
 */
export function readStartFolders(root) {
  const dir = path.join(root, 'uikit', 'src', 'start')
  if (!fs.existsSync(dir)) return []
  return readFolders(dir).filter((f) => !START_CLOSED.includes(f))
}

/** @param {string} dir */
function readFolders(dir) {
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name)
    .sort()
}

/**
 * Custom properties declared in the kit's tokens file.
 * @param {string} root
 */
export function readKitTokens(root) {
  const css = blankCssComments(
    fs.readFileSync(
      path.join(root, 'uikit', 'src', 'styles', 'tokens.css'),
      'utf8',
    ),
  )
  const names = new Set()
  for (const m of css.matchAll(DECL_RE)) names.add(m[1])
  return names
}

/** @param {string} dir @returns {string[]} */
function walk(dir) {
  if (!fs.existsSync(dir)) return []
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => {
    const abs = path.join(dir, d.name)
    return d.isDirectory() ? walk(abs) : [abs]
  })
}

/**
 * Findings over every file under `src/polka/` and `src/shelf/`.
 * @param {string} [root]
 * @returns {Finding[]}
 */
export function checkPolkaTree(root = ROOT) {
  const ctx = {
    uiFolders: readUiFolders(root),
    startFolders: readStartFolders(root),
    kitTokens: readKitTokens(root),
  }
  const files = [TREE, SHELF_TREE].flatMap((t) => walk(path.join(root, t)))
  const rels = files.map((f) =>
    path.relative(root, f).split(path.sep).join('/'),
  )
  /** @type {Finding[]} */
  const out = []
  // a missing door still owes its lines
  for (const door of DOORS) {
    if (!rels.includes(door)) out.push(...checkPolkaFile(door, '', ctx))
  }
  files.forEach((abs, i) => {
    const text = fs.readFileSync(abs, 'utf8')
    out.push(...checkPolkaFile(rels[i], text, ctx))
    if (CLOSED_DOORS.includes(rels[i])) {
      out.push(...checkClosedDoor(root, rels[i], text))
    }
  })
  return out
}

/** @param {Finding} f */
export const formatFinding = (f) =>
  `${f.file}:${f.line}: ${f.rule} (${f.detail})`

export function main(root = ROOT) {
  const findings = checkPolkaTree(root)
  for (const f of findings) console.error(formatFinding(f))
  if (findings.length > 0) return 1
  console.log('OK check-polka-tree')
  return 0
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  process.exitCode = main()
}

/**
 * The polka tree gate's door lists: scripts/check-polka-tree.mjs reads them;
 * edit this file, not the script (plain data, no code).
 *
 * - doors.<key>.door: the door file. modules: modules of uikit/src/ it opens,
 *   one `export * from '../../uikit/src/<module>'` line each, in this order (T1).
 * - picks: named re-export lines the door holds after its module lines, in
 *   this order (T1).
 * - allow: where the import closure of every door line may go below
 *   uikit/src/ (T6): whole folders, single modules (any extension), stylesheets
 *   alone, and the modules of other doors (modulesOfDoors). null: not a closed
 *   door. No closure holds a demo/ or scenarios/ file.
 * - heldBack: parts made door-ready that the door holds back, each with why; a
 *   reason starting with `T6:` names what the part's closure reaches. A fix
 *   moves the part to modules.
 * - cssDoors: each tree's stylesheet door with the kit sheets it may import.
 *   start: the Start door's closed folders and extra modules.
 */
export const DOOR_LISTS = {
  cssDoors: {
    'src/polka/kit.css': [
      '../../uikit/public/fonts/fonts.css',
      '../../uikit/src/styles/tokens.css',
      '../../uikit/src/styles/type.css',
      '../../uikit/src/styles/base.css',
    ],
    'src/shelf/kit.css': ['../../uikit/src/styles/tokens.css'],
  },
  start: {
    door: 'src/polka/kitStart.ts',
    spec: 'rd-prod-w1 §3: one line per folder of uikit/src/start/ but `closed`, in folder order, then one per `extras` module, in this order',
    closed: ['demo', 'scenarios'],
    extras: [
      'start/BookTile/line',
      'start/BooksHead/sort',
      'start/BooksHead/search',
      'start/UnsupportedScreen/texts',
      'start/useFolderDrop',
      'start/float',
      'book/NoPhotosScreen/NoPhotosScreen',
    ],
  },
  doors: {
    sample: {
      door: 'src/polka/kitSample.ts',
      spec: "rd-prod-w1 §9 P08a: the sample trip's data and addresses",
      modules: ['sample/thailand.data', 'sample/photos'],
      allow: null,
      heldBack: {},
    },
    frame: {
      door: 'src/polka/kitFrame.ts',
      spec: "rd-prod-w2 §3: closed parts of uikit/src/frame/; ShortcutsSheet's react-aria reaches the product as ui/ToastRegion's does",
      modules: [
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
      ],
      allow: {
        folders: [
          'ui',
          'core',
          'frame',
          'book',
          'start/FirstRun',
          'start/SampleLine',
          'start/Steps',
        ],
      },
      heldBack: {
        'frame/Preview/Preview': "app strict tsc: 'exactOptionalPropertyTypes'",
        'frame/TrayLine/TrayLine':
          "app strict tsc: 'exactOptionalPropertyTypes'",
      },
    },
    book: {
      door: 'src/polka/kitBook.ts',
      spec: 'rd-prod-w2 §3: closed parts of uikit/src/book/',
      modules: [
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
      ],
      allow: {
        folders: [
          'ui',
          'core',
          'frame',
          'book',
          'start/FirstRun',
          'start/SampleLine',
          'start/Steps',
        ],
      },
      heldBack: {
        'book/TileCross/TileCross':
          "app strict tsc: 'exactOptionalPropertyTypes'",
        'book/TrayNotice/TrayNotice':
          "app strict tsc: 'exactOptionalPropertyTypes'",
      },
    },
    finish: {
      door: 'src/polka/kitFinish.ts',
      spec: 'rd-prod-w6 §3 KF0: closed parts of uikit/src/finish/',
      modules: [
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
      ],
      // each pick settles a name two `export *` lines both export (TS2308): CheckList is the
      // part; the check's own CheckList type goes through as CheckState
      picks: [
        "export { CheckList } from '../../uikit/src/finish/CheckList/CheckList'",
        "export type { CheckList as CheckState } from '../../uikit/src/finish/check'",
      ],
      allow: {
        folders: [
          'ui',
          'core',
          'finish',
          'frame/FinishButton',
          'settings/CutText',
        ],
      },
      heldBack: {
        'finish/Cards/PdfCardView':
          "app strict tsc: 'exactOptionalPropertyTypes' (KF2's cards and their Cards/shared)",
        'finish/Cards/PublishCardView':
          "app strict tsc: 'exactOptionalPropertyTypes' (KF2's cards and their Cards/shared)",
        'finish/Cards/SiteCardView':
          "app strict tsc: 'exactOptionalPropertyTypes' (KF2's cards and their Cards/shared)",
      },
    },
    cover: {
      door: 'src/polka/kitCover.ts',
      spec: "rd-prod-w5 §3 KC0: closed parts of uikit/src/cover/; P34a opened the face, the set and the bar with their rules (types, designs, shop, the font list's words)",
      modules: [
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
      ],
      allow: {
        folders: [
          'ui',
          'core',
          'cover',
          'book/PhotoInFrame',
          'book/PhotoExtent',
          'book/CaptionField',
          'frame/PhotoBar',
        ],
        modules: ['book/types', 'book/SpreadPaper/Slot'],
      },
      heldBack: {
        'cover/CoverPhoto/CoverPhotoView':
          'T6: book/SpreadPaper/paperSrc (KC2, #1182)',
      },
    },
    settings: {
      door: 'src/polka/kitSettings.ts',
      spec: 'rd-prod-w7 §3 KS0: closed parts of uikit/src/settings/',
      modules: [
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
      ],
      allow: {
        folders: [
          'ui',
          'core',
          'settings',
          'frame/BackButton',
          'finish/CheckList',
          'finish/FailBlock',
        ],
        modules: ['finish/check'],
      },
      heldBack: {},
    },
    kitShelf: {
      door: 'src/polka/kitShelf.ts',
      spec: "rd-prod-w8 §3, P50a: the polka tree's Shelf door, the Preview's parts",
      modules: ['frame/Preview/Preview', 'shelf/PreviewBook/preview'],
      allow: {
        folders: ['ui', 'shelf/site', 'frame/Preview'],
        modules: [
          'shelf/PreviewBook/preview',
          'core/arrival',
          'book/SpreadPaper/paperTone',
          'cover/tone',
        ],
      },
      heldBack: {},
    },
    shelf: {
      door: 'src/shelf/kit.ts',
      spec: "rd-prod-w8 §2 R2, §3: the site's own door (tree src/shelf/)",
      modules: [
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
      ],
      allow: {
        folders: ['shelf/site'],
        modules: [
          'shelf/PreviewBook/preview',
          'core/arrival',
          'book/SpreadPaper/paperTone',
        ],
      },
      heldBack: {},
    },
    design: {
      door: 'src/polka/kitDesign.ts',
      spec: 'rd-prod-w3 §3 KD0: closed parts of uikit/src/design/',
      modules: [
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
      ],
      allow: {
        folders: [
          'ui',
          'core',
          'design',
          'book/PhotoInFrame',
          'book/PhotoExtent',
          'frame/Table',
        ],
        modules: [
          'book/types',
          'book/place',
          'book/SpreadPaper/Slot',
          'book/SpreadPaper/PaperBox',
          'book/SpreadPaper/PaperText',
        ],
        // sheets alone (not their modules): the paper's, the master item's type and place (rd-prod-w4 KM4)
        sheets: ['book/SpreadPaper/SpreadPaper.css'],
      },
      heldBack: {},
    },
    masters: {
      door: 'src/polka/kitMasters.ts',
      spec: 'rd-prod-w4 §3 KM0: closed parts of uikit/src/masters/',
      modules: [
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
      ],
      allow: {
        folders: [
          'ui',
          'core',
          'masters',
          'book/Carried',
          'frame/ZoomItem',
          // `ZoomItem`'s camera (P32a's `MasterBar`): the Design door opens the same folder
          'frame/Table',
        ],
        modules: [
          'book/types',
          'frame/SizeButton/sizePopover',
          // the paper's type under `design/TextFrame/TextFrame` (rd-prod-w4 §3 deviation, no `demo/` in it)
          'book/place',
          'book/SpreadPaper/PaperText',
        ],
        // the Design door's, and `MasterBar`'s bar look (no module of SpreadBar)
        sheets: [
          'book/SpreadPaper/SpreadPaper.css',
          'frame/SpreadBar/SpreadBar.css',
        ],
        // and the `design/` modules `kitDesign.ts` names
        modulesOfDoors: ['design'],
      },
      heldBack: {
        'masters/MasterInspector/MasterInspector':
          "app strict tsc: its NumberField `unit` under 'exactOptionalPropertyTypes'",
        'masters/ItemMenu/ItemMenu':
          "app strict tsc: its `keys` prop under 'exactOptionalPropertyTypes'",
        'masters/MasterInspector/MasterTextPanel':
          'T6: design/Inspector/ (FrameSection, Inspector, TextSection, order, styles, values, limits), book/SpreadPaper/Slot',
        'masters/ChangedPanel/ChangedPanel':
          'T6: design/Inspector/ (Inspector, TextSection, values, limits), book/SpreadPaper/Slot',
      },
    },
  },
}

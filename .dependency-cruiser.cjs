/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    {
      name: 'lib-is-pure',
      comment:
        'src/lib must stay DOM/framework-free and must not import photo UI or App.',
      severity: 'error',
      from: { path: '^src/lib' },
      to: {
        path: ['^src/(photo|perf|App)', 'node_modules/(react|react-dom)(/|$)'],
      },
    },
    {
      name: 'core-is-pure',
      comment:
        'src/core must stay pure: no React/DOM UI modules or photo/perf/App/render imports.',
      severity: 'error',
      from: { path: '^src/core' },
      to: {
        path: [
          '^src/(photo|perf|App|editor|render|project|assets)',
          'node_modules/(react|react-dom)(/|$)',
        ],
      },
    },
    {
      name: 'render-no-platform',
      comment:
        'src/render paints resolved items only and must not import editor, photo, or platform modules.',
      severity: 'error',
      from: { path: '^src/render' },
      to: {
        path: ['^src/(editor|photo|project|publish|perf|App|assets)'],
      },
    },
    {
      name: 'assets-no-react',
      comment:
        'src/assets is domain/platform adapters and must not import React or App UI.',
      severity: 'error',
      from: { path: '^src/assets' },
      to: {
        path: ['^src/(App|editor)', 'node_modules/(react|react-dom)(/|$)'],
      },
    },
    {
      name: 'photo-helpers-no-react',
      comment:
        'Pure photo helpers must not import React (keep them unit/mutation-testable).',
      severity: 'error',
      from: {
        path: '^src/photo/(aspectRatio|formatBytes|mime|normalizeOrientation|jpegSof|exifSchema|exifOrientationLabel)\\.ts$',
      },
      to: {
        path: 'node_modules/(react|react-dom)(/|$)',
      },
    },
    {
      name: 'kit-through-the-door',
      comment:
        'The product reads the kit only through src/polka/kit.ts (docs/design.md "How the product reads the kit").',
      severity: 'error',
      from: {
        path: '^src/',
        pathNot: [
          '^src/polka/kit(Start|Sample|Frame|Book|Finish|Cover|Settings|Shelf|Design|Masters)?\\.ts$',
          '^src/shelf/kit\\.ts$',
        ],
      },
      to: { path: '(^uikit/|photobooks-ui-kit)' },
    },
    {
      name: 'door-takes-components',
      comment:
        'The kit door opens uikit/src/ui/ only; more of the kit comes in by a wave Spec, one line at a time.',
      severity: 'error',
      from: { path: '^src/polka/kit\\.ts$' },
      to: { path: '^uikit/', pathNot: '^uikit/src/ui/' },
    },
    {
      name: 'door-takes-components',
      comment:
        'The Start door (src/polka/kitStart.ts) opens Start parts and NoPhotosScreen only (Designer Spec rd-prod-w1 §3).',
      severity: 'error',
      from: { path: '^src/polka/kitStart\\.ts$' },
      to: {
        path: '^uikit/',
        pathNot: '^uikit/src/(start/(?!demo/|scenarios/)|book/NoPhotosScreen/)',
      },
    },
    {
      name: 'door-takes-components',
      comment:
        'The sample door (src/polka/kitSample.ts) opens the sample data and its addresses only (Designer Spec rd-prod-w1 §9 P08a).',
      severity: 'error',
      from: { path: '^src/polka/kitSample\\.ts$' },
      to: {
        path: '^uikit/',
        pathNot: '^uikit/src/sample/(thailand\\.data|photos)\\.ts$',
      },
    },
    {
      name: 'door-takes-components',
      comment:
        'The frame door (src/polka/kitFrame.ts) opens closed parts of uikit/src/frame/ only; check-polka-tree T6 guards their closure (Designer Spec rd-prod-w2 §3).',
      severity: 'error',
      from: { path: '^src/polka/kitFrame\\.ts$' },
      to: { path: '^uikit/', pathNot: '^uikit/src/frame/' },
    },
    {
      name: 'door-takes-components',
      comment:
        'The book door (src/polka/kitBook.ts) opens closed parts of uikit/src/book/ only; check-polka-tree T6 guards their closure (Designer Spec rd-prod-w2 §3).',
      severity: 'error',
      from: { path: '^src/polka/kitBook\\.ts$' },
      to: { path: '^uikit/', pathNot: '^uikit/src/book/' },
    },
    {
      name: 'door-takes-components',
      comment:
        'The Finish door (src/polka/kitFinish.ts) opens closed parts of uikit/src/finish/ only; check-polka-tree T6 guards their closure (Designer Spec rd-prod-w6 §3).',
      severity: 'error',
      from: { path: '^src/polka/kitFinish\\.ts$' },
      to: { path: '^uikit/', pathNot: '^uikit/src/finish/' },
    },
    {
      name: 'door-takes-components',
      comment:
        'The Cover door (src/polka/kitCover.ts) opens closed parts of uikit/src/cover/ only; check-polka-tree T6 guards their closure (Designer Spec rd-prod-w5 §3).',
      severity: 'error',
      from: { path: '^src/polka/kitCover\\.ts$' },
      to: { path: '^uikit/', pathNot: '^uikit/src/cover/' },
    },
    {
      name: 'door-takes-components',
      comment:
        'The Settings door (src/polka/kitSettings.ts) opens closed parts of uikit/src/settings/ only; check-polka-tree T6 guards their closure (Designer Spec rd-prod-w7 §3).',
      severity: 'error',
      from: { path: '^src/polka/kitSettings\\.ts$' },
      to: { path: '^uikit/', pathNot: '^uikit/src/settings/' },
    },
    {
      name: 'door-takes-components',
      comment:
        "The polka tree's Shelf door (src/polka/kitShelf.ts) opens the Preview's parts of uikit/src/shelf/ and uikit/src/frame/Preview/ only; check-polka-tree T6 guards their closure (Designer Spec rd-prod-w8 §3).",
      severity: 'error',
      from: { path: '^src/polka/kitShelf\\.ts$' },
      to: {
        path: '^uikit/',
        pathNot:
          '^uikit/src/(shelf/(site/|PreviewBook/preview\\.)|frame/Preview/)',
      },
    },
    {
      name: 'door-takes-components',
      comment:
        "The site's door (src/shelf/kit.ts) opens modules of uikit/src/shelf/site/ only; check-polka-tree T6 guards their closure (Designer Spec rd-prod-w8 §3).",
      severity: 'error',
      from: { path: '^src/shelf/kit\\.ts$' },
      to: { path: '^uikit/', pathNot: '^uikit/src/shelf/site/' },
    },
    {
      name: 'door-takes-components',
      comment:
        'The Design door (src/polka/kitDesign.ts) opens closed parts of uikit/src/design/ only; check-polka-tree T6 guards their closure (Designer Spec rd-prod-w3 §3).',
      severity: 'error',
      from: { path: '^src/polka/kitDesign\\.ts$' },
      to: { path: '^uikit/', pathNot: '^uikit/src/design/' },
    },
    {
      name: 'door-takes-components',
      comment:
        'The Masters door (src/polka/kitMasters.ts) opens closed parts of uikit/src/masters/ only; check-polka-tree T6 guards their closure (Designer Spec rd-prod-w4 §3).',
      severity: 'error',
      from: { path: '^src/polka/kitMasters\\.ts$' },
      to: { path: '^uikit/', pathNot: '^uikit/src/masters/' },
    },
    {
      name: 'kit-start-stays-closed',
      comment:
        'Start parts take their data by props: they import only ui/, each other, core/arrival, core/brand and frame/MoreMenu/ (never start/demo/, scenarios, cover/, sample/).',
      severity: 'error',
      from: {
        path: [
          '^uikit/src/start/(?!demo/|scenarios/)',
          '^uikit/src/book/NoPhotosScreen/',
          '^uikit/src/frame/MoreMenu/',
        ],
      },
      to: {
        path: '^uikit/src/',
        pathNot:
          '^uikit/src/(ui/|start/(?!demo/|scenarios/)|book/NoPhotosScreen/|core/(arrival|brand)|frame/MoreMenu/)',
      },
    },
    {
      name: 'kit-ui-stays-closed',
      comment:
        'Kit components import only each other and uikit/src/core/ (Picture -> arrival.ts).',
      severity: 'error',
      from: { path: '^uikit/src/ui/' },
      to: { path: '^uikit/src/', pathNot: '^uikit/src/(ui|core)/' },
    },
    {
      name: 'polka-no-old-ui',
      comment: 'The new tree does not import the old chrome (src/ui/).',
      severity: 'error',
      from: { path: '^src/polka/' },
      to: { path: '^src/ui/' },
    },
    {
      name: 'polka-no-old-screens',
      comment:
        'The new tree imports no old screen (.tsx of src/editor/): they bring Tailwind classes. A wave Spec allows a file by name.',
      severity: 'error',
      from: { path: '^src/polka/' },
      to: { path: '^src/editor/.+\\.tsx$' },
    },
    {
      name: 'shelf-own-tree',
      comment:
        "The site's tree is a bundle of its own: src/shelf/ takes nothing from src/polka/, src/ui/, src/editor/ (Designer Spec rd-prod-w8 §2 R2).",
      severity: 'error',
      from: { path: '^src/shelf/' },
      to: { path: '^src/(polka|ui|editor)/' },
    },
    {
      name: 'old-no-polka',
      comment: 'The old tree never imports the new one.',
      severity: 'error',
      from: { path: ['^src/(ui|editor)/', '^src/App\\.tsx$'] },
      to: { path: '^src/polka/' },
    },
    {
      name: 'ui-is-presentational',
      comment:
        'src/ui is presentational chrome: must not import domain/editor modules.',
      severity: 'error',
      from: { path: '^src/ui' },
      to: {
        path: '^src/(core|editor|project)(/|$)',
      },
    },
  ],
  options: {
    doNotFollow: {
      path: 'node_modules',
    },
    tsPreCompilationDeps: true,
    tsConfig: {
      fileName: 'tsconfig.app.json',
    },
    enhancedResolveOptions: {
      exportsFields: ['exports'],
      conditionNames: ['import', 'require', 'node', 'default'],
    },
  },
}

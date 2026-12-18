import { readFile } from 'node:fs/promises'
import { describe, expect, it, vi } from 'vitest'
import {
  CHROME_FACES,
  KIT_PUBLIC_DIR,
  SITE_FONTS_CSS,
  SITE_ICONS,
  SITE_VIEWER_MANIFEST,
  siteFonts,
  siteViewerManifest,
  siteViewerManifestPlugin,
} from './vite-site-viewer-manifest.mjs'

/** Output bundle shaped like Vite's: the site entry shares a chunk with main. */
function bundle() {
  const meta = (css = [], assets = []) => ({
    importedCss: new Set(css),
    importedAssets: new Set(assets),
  })
  return {
    'assets/main.js': {
      type: 'chunk',
      fileName: 'assets/main.js',
      name: 'main',
      isEntry: true,
      imports: ['assets/shared.js'],
      viteMetadata: meta(['assets/main.css']),
    },
    'assets/site.js': {
      type: 'chunk',
      fileName: 'assets/site.js',
      name: 'site',
      isEntry: true,
      imports: ['assets/shared.js', 'assets/view.js'],
      dynamicImports: ['assets/sample.js', 'assets/gl.js'],
      viteMetadata: meta(['assets/site.css']),
    },
    'assets/gl.js': {
      type: 'chunk',
      fileName: 'assets/gl.js',
      name: 'book3dGl',
      isEntry: false,
      imports: ['assets/shared.js', 'assets/glShared.js'],
      dynamicImports: ['assets/three.js'],
      viteMetadata: meta(['assets/glShared.css']),
    },
    'assets/glShared.js': {
      type: 'chunk',
      fileName: 'assets/glShared.js',
      name: 'focusTrap',
      isEntry: false,
      imports: [],
      viteMetadata: meta(),
    },
    'assets/three.js': {
      type: 'chunk',
      fileName: 'assets/three.js',
      name: 'three.module.min',
      isEntry: false,
      imports: [],
      viteMetadata: meta(),
    },
    'assets/view.js': {
      type: 'chunk',
      fileName: 'assets/view.js',
      name: 'view',
      isEntry: false,
      imports: ['assets/shared.js'],
      viteMetadata: meta(['assets/view.css'], ['assets/paper.png']),
    },
    'assets/shared.js': {
      type: 'chunk',
      fileName: 'assets/shared.js',
      name: 'shared',
      isEntry: false,
      imports: [],
      viteMetadata: meta(),
    },
    'assets/sample.js': {
      type: 'chunk',
      fileName: 'assets/sample.js',
      name: 'sampleShell',
      isEntry: false,
      imports: [],
      viteMetadata: meta(),
    },
    'assets/site.css': { type: 'asset', fileName: 'assets/site.css' },
  }
}

const FONTS = {
  css: 'fonts/fonts.css',
  files: ['fonts/a-latin-wght-normal.woff2', 'fonts/b.woff2'],
  preload: ['fonts/a-latin-wght-normal.woff2'],
}

describe('siteFonts', () => {
  it('lists the stylesheet, each face once and the Latin upright faces to preload', () => {
    const css = [
      "src: url('./inter-latin-wght-normal.woff2') format('woff2');",
      'src: url("lora-latin-wght-italic.woff2");',
      'src: url(./inter-cyrillic-wght-normal.woff2);',
      "src: url('./inter-latin-wght-normal.woff2');",
    ].join('\n')

    expect(siteFonts(css)).toEqual({
      css: SITE_FONTS_CSS,
      files: [
        'fonts/inter-cyrillic-wght-normal.woff2',
        'fonts/inter-latin-wght-normal.woff2',
        'fonts/lora-latin-wght-italic.woff2',
      ],
      preload: ['fonts/inter-latin-wght-normal.woff2'],
    })
  })
})

describe('siteViewerManifest', () => {
  it('lists the entry, its static imports, CSS and assets, the lazy GL chunks unlinked; not the sample shell or main', () => {
    expect(siteViewerManifest(bundle(), 'site', FONTS)).toEqual({
      entry: 'assets/site.js',
      css: ['fonts/fonts.css', 'assets/view.css', 'assets/site.css'],
      preload: ['fonts/a-latin-wght-normal.woff2'],
      files: [
        'assets/gl.js',
        'assets/glShared.css',
        'assets/glShared.js',
        'assets/paper.png',
        'assets/shared.js',
        'assets/site.css',
        'assets/site.js',
        'assets/three.js',
        'assets/view.css',
        'assets/view.js',
        'fonts/OFL-Newsreader.txt',
        'fonts/a-latin-wght-normal.woff2',
        'fonts/b.woff2',
        'fonts/fonts.css',
        'fonts/newsreader-latin-ext-opsz-italic.woff2',
        'fonts/newsreader-latin-ext-opsz-normal.woff2',
        'fonts/newsreader-latin-opsz-italic.woff2',
        'fonts/newsreader-latin-opsz-normal.woff2',
        'fonts/schibsted-grotesk-latin-ext-wght-normal.woff2',
        'fonts/schibsted-grotesk-latin-wght-normal.woff2',
        'icons/apple-touch-icon.png',
        'icons/favicon-48.ico',
        'icons/favicon.svg',
      ],
    })
  })

  it('lists the tab icons and the chrome face once each; no web manifest, no app icons, no Site Inter Display', () => {
    const { files, preload } = siteViewerManifest(bundle(), 'site', {
      ...FONTS,
      files: [...FONTS.files, ...CHROME_FACES],
    })
    const listed = [...CHROME_FACES, ...Object.keys(SITE_ICONS)]

    expect(listed.map((file) => files.filter((f) => f === file))).toEqual(
      listed.map((file) => [file]),
    )
    expect(SITE_ICONS).toEqual({
      'icons/apple-touch-icon.png': 'apple-touch-icon.png',
      'icons/favicon-48.ico': 'favicon.ico',
      'icons/favicon.svg': 'favicon.svg',
    })
    // No `…/favicon.ico` URL: Chromium request interception fails those.
    expect(
      files.filter((file) =>
        /webmanifest|(^|\/)icon-\d|inter-.*opsz|(^|\/)favicon\.ico$/.test(file),
      ),
    ).toEqual([])
    expect(preload).toEqual(FONTS.preload)
  })

  it('throws when the entry is not in the bundle', () => {
    expect(() => siteViewerManifest(bundle(), 'viewer', FONTS)).toThrow(
      'No "viewer" entry chunk in the bundle',
    )
  })
})

describe('CHROME_FACES: the kit faces the site sets (M295)', () => {
  it('carries Newsreader upright and italic with its licence; each face is declared by the kit and the site', async () => {
    expect(CHROME_FACES.filter((f) => /newsreader/i.test(f))).toEqual([
      'fonts/OFL-Newsreader.txt',
      'fonts/newsreader-latin-ext-opsz-italic.woff2',
      'fonts/newsreader-latin-ext-opsz-normal.woff2',
      'fonts/newsreader-latin-opsz-italic.woff2',
      'fonts/newsreader-latin-opsz-normal.woff2',
    ])
    const kit = await readFile(`${KIT_PUBLIC_DIR}/fonts/fonts.css`, 'utf8')
    const site = await readFile('src/shelf/site.css', 'utf8')
    for (const face of CHROME_FACES.filter((f) => f.endsWith('.woff2'))) {
      const name = face.slice('fonts/'.length)
      expect(kit).toContain(`url(./${name})`)
      expect(site).toContain(`url('../../${KIT_PUBLIC_DIR}/${face}')`)
    }
  })
})

describe('siteViewerManifestPlugin', () => {
  it('emits the manifest with the public UI fonts and the kit chrome face as build assets', async () => {
    const plugin = siteViewerManifestPlugin('site')
    const emitFile = vi.fn()

    plugin.configResolved({ publicDir: 'public', root: '.' })
    await plugin.generateBundle.call({ emitFile }, {}, bundle())

    expect(plugin.apply).toBe('build')
    for (const face of CHROME_FACES) {
      expect(emitFile).toHaveBeenCalledWith({
        type: 'asset',
        fileName: face,
        source: await readFile(`${KIT_PUBLIC_DIR}/${face}`),
      })
    }
    for (const [icon, name] of [
      ['icons/apple-touch-icon.png', 'apple-touch-icon.png'],
      ['icons/favicon-48.ico', 'favicon.ico'],
      ['icons/favicon.svg', 'favicon.svg'],
    ]) {
      const source = await readFile(`public/${name}`)
      expect(source.byteLength).toBeGreaterThan(0)
      expect(emitFile).toHaveBeenCalledWith({
        type: 'asset',
        fileName: icon,
        source,
      })
    }
    const fonts = siteFonts(await readFile('public/fonts/fonts.css', 'utf8'))
    expect(fonts.files).toHaveLength(9)
    expect(fonts.preload).toEqual([
      'fonts/inter-latin-wght-normal.woff2',
      'fonts/lora-latin-wght-normal.woff2',
    ])
    expect(emitFile).toHaveBeenCalledWith({
      type: 'asset',
      fileName: SITE_VIEWER_MANIFEST,
      source: `${JSON.stringify(siteViewerManifest(bundle(), 'site', fonts))}\n`,
    })
  })
})

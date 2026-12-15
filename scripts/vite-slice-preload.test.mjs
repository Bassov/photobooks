import { describe, expect, it, vi } from 'vitest'
import {
  slicePreload,
  slicePreloadDeps,
  styledSlices,
} from './vite-slice-preload.mjs'

const HOSTS = [{ host: '/src/oldTree.ts', styled: '/src/oldTreeMount.ts' }]
const OPTIONS = { hosts: HOSTS, perImport: 2 }

/**
 * Output bundle shaped like Vite's: main imports the sliced host, whose
 * slices are `a`, `b` and the styled `mount`.
 * @param {Record<string, string[]>} [css] importedCss by file
 */
function bundle(css = {}) {
  /** @param {string} fileName @param {object} rest */
  const chunk = (fileName, rest) => ({
    type: 'chunk',
    fileName,
    facadeModuleId: null,
    imports: [],
    dynamicImports: [],
    viteMetadata: { importedCss: new Set(css[fileName] ?? []) },
    ...rest,
  })
  return {
    'assets/main.js': chunk('assets/main.js', {
      facadeModuleId: '/r/src/main.tsx',
      imports: ['assets/runtime.js'],
      dynamicImports: ['assets/oldTree.js'],
    }),
    'assets/runtime.js': chunk('assets/runtime.js', {}),
    'assets/oldTree.js': chunk('assets/oldTree.js', {
      facadeModuleId: '/r/src/oldTree.ts',
      imports: ['assets/runtime.js'],
      dynamicImports: ['assets/a.js', 'assets/b.js', 'assets/mount.js'],
    }),
    'assets/a.js': chunk('assets/a.js', {
      imports: ['assets/shared.js', 'assets/runtime.js'],
    }),
    'assets/b.js': chunk('assets/b.js', {
      imports: ['assets/shared.js', 'assets/b2.js'],
    }),
    'assets/shared.js': chunk('assets/shared.js', {}),
    'assets/b2.js': chunk('assets/b2.js', {}),
    'assets/mount.js': chunk('assets/mount.js', {
      facadeModuleId: '/r/src/oldTreeMount.ts',
      imports: ['assets/ui.js', 'assets/b.js'],
    }),
    'assets/ui.js': chunk('assets/ui.js', {}),
    'assets/mount.css': { type: 'asset', fileName: 'assets/mount.css' },
  }
}

describe('slicePreloadDeps', () => {
  it('starts the slices from the import of the sliced chunk', () => {
    // Arrange
    const deps = ['assets/oldTree.js']

    // Act
    const out = slicePreloadDeps(
      bundle(),
      'assets/oldTree.js',
      'assets/main.js',
      deps,
      OPTIONS,
    )

    // Assert: the host's own files (runtime) are already loaded
    expect(out).toEqual([
      'assets/oldTree.js',
      'assets/a.js',
      'assets/shared.js',
    ])
  })

  it('gives each slice the next share, in slice order', () => {
    const output = bundle()
    const deps = (file, own) =>
      slicePreloadDeps(output, file, 'assets/oldTree.js', own, OPTIONS)

    expect(deps('assets/a.js', ['assets/a.js', 'assets/shared.js'])).toEqual([
      'assets/a.js',
      'assets/shared.js',
      'assets/b.js',
      'assets/b2.js',
    ])
    expect(deps('assets/b.js', ['assets/b.js'])).toEqual([
      'assets/b.js',
      'assets/mount.js',
      'assets/ui.js',
    ])
    expect(deps('assets/mount.js', ['assets/mount.js'])).toEqual([
      'assets/mount.js',
    ])
  })

  it('leaves imports outside sliced chunks alone', () => {
    const deps = ['assets/x.js']

    expect(
      slicePreloadDeps(
        bundle(),
        'assets/x.js',
        'assets/main.js',
        deps,
        OPTIONS,
      ),
    ).toBe(deps)
    expect(
      slicePreloadDeps(
        undefined,
        'assets/a.js',
        'assets/oldTree.js',
        deps,
        OPTIONS,
      ),
    ).toBe(deps)
  })
})

describe('styledSlices', () => {
  it('lets the styled import carry CSS', () => {
    expect(
      styledSlices(bundle({ 'assets/mount.js': ['assets/mount.css'] }), HOSTS),
    ).toEqual([])
  })

  it('names each slice that pulls a stylesheet', () => {
    const output = bundle({ 'assets/shared.js': ['assets/shared.css'] })

    expect(styledSlices(output, HOSTS)).toEqual([
      'assets/a.js -> assets/shared.css',
      'assets/b.js -> assets/shared.css',
    ])
  })
})

describe('slicePreload', () => {
  /** @param {ReturnType<typeof slicePreload>} preload @param {object} output */
  function generate(preload, output) {
    const error = vi.fn((message) => {
      throw new Error(message)
    })
    const hook = /** @type {any} */ (preload.plugin.generateBundle)
    hook.handler.call({ error }, {}, output)
    return error
  }

  it('resolves dependencies from the bundle it was handed', () => {
    const preload = slicePreload(OPTIONS)
    const deps = ['assets/oldTree.js']
    const context = { hostId: 'assets/main.js', hostType: 'js' }
    expect(
      preload.resolveDependencies('assets/oldTree.js', deps, context),
    ).toBe(deps)

    generate(preload, bundle())

    expect(
      preload.resolveDependencies('assets/oldTree.js', deps, context),
    ).toEqual(['assets/oldTree.js', 'assets/a.js', 'assets/shared.js'])
  })

  it('fails the build when a slice pulls a stylesheet', () => {
    const preload = slicePreload(OPTIONS)

    expect(() =>
      generate(preload, bundle({ 'assets/b2.js': ['assets/b2.css'] })),
    ).toThrow(
      'a slice pulls a stylesheet (keep CSS in the styled import): assets/b.js -> assets/b2.css',
    )
  })

  it('applies to builds only', () => {
    expect(slicePreload(OPTIONS).plugin).toMatchObject({
      name: 'slice-preload',
      apply: 'build',
    })
  })
})

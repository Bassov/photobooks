import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

/**
 * Tailwind's automatic source scan reads .gitignore only inside a git repo.
 * In a copy of the tree without .git (a scratch build under .cache/agent) it
 * walked the symlinked node_modules and grew `vite build` to 22.7 GB until
 * the OOM killer took it (oom-worker-cap). The utilities import therefore
 * turns the scan off and lists its sources.
 */
const APP_CSS = readFileSync('styles/app.css', 'utf8')

/** `@import 'tailwindcss…'` lines that leave the automatic scan on. */
function autoScannedImports(css: string): string[] {
  return css
    .split('\n')
    .filter((line) => /@import\s+['"]tailwindcss/.test(line))
    .filter((line) => !/\bsource\(none\)/.test(line))
    .filter((line) => !/tailwindcss\/theme(?:\.css)?['"]/.test(line))
}

describe('Tailwind sources', () => {
  it('flags a utilities import without source(none)', () => {
    expect(
      autoScannedImports("@import 'tailwindcss/utilities.css' layer(u);"),
    ).toHaveLength(1)
    expect(autoScannedImports('@import "tailwindcss";')).toHaveLength(1)
    expect(
      autoScannedImports(
        "@import 'tailwindcss/utilities.css' layer(u) source(none);",
      ),
    ).toEqual([])
    expect(
      autoScannedImports("@import 'tailwindcss/theme.css' layer(theme);"),
    ).toEqual([])
  })

  it('scans only the listed app sources in styles/app.css', () => {
    expect(autoScannedImports(APP_CSS)).toEqual([])
    const sources = [...APP_CSS.matchAll(/^@source\s+'([^']+)';/gm)].map(
      (m) => m[1],
    )
    expect(sources).toEqual(['../index.html', '../src', '../uikit/src'])
  })
})

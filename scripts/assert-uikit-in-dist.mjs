/**
 * Fail the build when the UI kit is missing from the deploy bundle.
 * The Worker serves ./dist with SPA fallback, so a missing dist/uikit/
 * silently serves the app at /uikit/ instead of the kit (regressed in #290).
 */
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

function checkKit(kitDir) {
  const index = join(kitDir, 'index.html')
  if (!existsSync(index)) return `missing ${index}`
  const html = readFileSync(index, 'utf8')
  if (!html.includes('assets/kit.js'))
    return `${index} does not load the kit bundle (assets/kit.js)`
  if (!existsSync(join(kitDir, 'assets', 'kit.js')))
    return `missing ${join(kitDir, 'assets', 'kit.js')}`
  return null
}

/** Both kits: the old one at dist/uikit/, the new one (redesign tree uikit/next/) at
 *  dist/uikit/next/ with its self-hosted fonts and their licence beside them. */
export function checkUikitInDist(distDir) {
  const kit = join(distDir, 'uikit')
  const next = join(kit, 'next')
  const licence = join(next, 'fonts', 'OFL-SchibstedGrotesk.txt')
  return (
    checkKit(kit) ??
    checkKit(next) ??
    (existsSync(licence) ? null : `missing ${licence}`)
  )
}

export function main(distDir = 'dist') {
  const err = checkUikitInDist(distDir)
  if (err) {
    console.error(`assert-uikit-in-dist: ${err}`)
    return 1
  }
  console.log('assert-uikit-in-dist: ok')
  return 0
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  process.exitCode = main(process.argv[2])
}

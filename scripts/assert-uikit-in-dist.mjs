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

/** A `<script>` tag without a `src` attribute: the deploy CSP (`script-src 'self'`) blocks it. */
const INLINE_SCRIPT = /<script\b(?![^>]*\ssrc\s*=)[^>]*>/i

/** The old new-kit address (dist/uikit/next) only forwards: an index, no bundle, the
 *  forwarding script in its own file (an inline one is blocked by the deploy CSP). */
function checkForwarder(dir) {
  const index = join(dir, 'index.html')
  if (!existsSync(index)) return `missing ${index}`
  const html = readFileSync(index, 'utf8')
  if (html.includes('kit.js'))
    return `${index} loads a kit bundle (it only forwards to ../index.html)`
  if (INLINE_SCRIPT.test(html))
    return `${index} has an inline <script> (blocked by script-src 'self'; load ./forward.js)`
  if (!existsSync(join(dir, 'forward.js')))
    return `missing ${join(dir, 'forward.js')}`
  return null
}

/** The kit (Polka) at dist/uikit/ with its self-hosted fonts and their licence, the frozen
 *  old kit at dist/uikit/archive/, the forwarder at dist/uikit/next. */
export function checkUikitInDist(distDir) {
  const kit = join(distDir, 'uikit')
  const licence = join(kit, 'fonts', 'OFL-SchibstedGrotesk.txt')
  return (
    checkKit(kit) ??
    (existsSync(licence) ? null : `missing ${licence}`) ??
    checkKit(join(kit, 'archive')) ??
    checkForwarder(join(kit, 'next'))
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

// Builds the kit (vite.next.config.ts) into <outDir> with emptyOutDir. Its public/ folder brings the frozen
// old kit to <outDir>/archive/ and the forwarder of the old address to <outDir>/next/index.html.
// Usage: node scripts/build.mjs [--outDir <dir>] [--emptyOutDir]
// The deploy script appends `--outDir ../dist/uikit --emptyOutDir`; <dir> is relative to uikit/.
import path from "node:path"
import { build } from "vite"

const root = path.resolve(import.meta.dirname, "..")

function outDirArg(argv) {
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === "--outDir") return argv[i + 1]
    if (a.startsWith("--outDir=")) return a.slice("--outDir=".length)
  }
  return "dist"
}

const outDir = path.resolve(root, outDirArg(process.argv.slice(2)))

// emptyOutDir is always on (so `--emptyOutDir` changes nothing).
await build({ configFile: path.join(root, "vite.next.config.ts"), build: { outDir, emptyOutDir: true } })

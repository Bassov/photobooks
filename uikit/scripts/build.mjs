// Builds both kits with one command: the old kit (vite.config.ts) into <outDir> with emptyOutDir,
// then the new kit (vite.next.config.ts) into <outDir>/next without emptying it.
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

// emptyOutDir is always on for the old build (so `--emptyOutDir` changes nothing) and off for the
// new one: its folder <outDir>/next was just emptied with its parent.

await build({ root, configFile: path.join(root, "vite.config.ts"), build: { outDir, emptyOutDir: true } })
await build({ configFile: path.join(root, "vite.next.config.ts"), build: { outDir: path.join(outDir, "next"), emptyOutDir: false } })

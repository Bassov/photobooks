import { defineConfig } from "vite"
import react from "@vitejs/plugin-react"
import path from "node:path"
import { fileProtocolHtml } from "./scripts/file-protocol.ts"

// The new kit (redesign program, tree `next/`). Opens from disk (file://) like the old kit:
// relative base, one classic (non-module) bundle. Fonts are NOT inlined: they ship as files in
// public/fonts/ beside their licences and load through ./fonts/fonts.css.
// scripts/build.mjs runs this after the old kit's build, into <outDir>/next/.
const here = import.meta.dirname

export default defineConfig({
  root: path.resolve(here, "next"),
  base: "./",
  plugins: [react(), fileProtocolHtml()],
  build: {
    outDir: path.resolve(here, "dist/next"),
    emptyOutDir: false,
    assetsInlineLimit: 0,
    modulePreload: false,
    cssCodeSplit: false,
    // CSS ships as written: the minifier would rewrite token values (rgba() → #rrggbbaa, 120ms → .12s),
    // and the tokens must read from :root exactly as the Studio wrote them (spec section 1).
    cssMinify: false,
    chunkSizeWarningLimit: 4000,
    rollupOptions: { output: { format: "iife", entryFileNames: "assets/kit.js", assetFileNames: "assets/[name][extname]" } },
  },
})

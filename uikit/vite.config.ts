import { defineConfig } from "vite"
import react from "@vitejs/plugin-react"
import path from "node:path"
import { fileProtocolHtml } from "./scripts/file-protocol.ts"

// The new kit (redesign program; its tree sits at the kit's root since switch SW5). Opens from disk (file://) like the old kit:
// relative base, one classic (non-module) bundle. Fonts are NOT inlined: they ship as files in
// public/fonts/ beside their licences and load through ./fonts/fonts.css.
// scripts/build.mjs builds it into <outDir> (the kit's root); public/archive/ is the frozen old kit.
const here = import.meta.dirname

export default defineConfig({
  base: "./",
  plugins: [react(), fileProtocolHtml()],
  build: {
    outDir: path.resolve(here, "dist"),
    emptyOutDir: true,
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

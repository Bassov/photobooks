import type { Page } from '@playwright/test'

export type TestLibraryName =
  'one' | 'shelf' | 'folder' | 'portraits' | 'mixed' | 'old'

/** `manifest.json` of a made library (`scripts/test-library.mjs`). */
export interface TestLibraryManifest {
  version: number
  name: TestLibraryName
  /** The OPFS folder Polka keeps the books in. */
  folder: string
  books: { id: string; title: string; photos: number }[]
  roots: { bookId: string; dir: string; rootId: string }[]
  /** Path in the library folder → SHA-256 of its bytes. */
  files: Record<string, string>
  sizes: Record<string, number>
}

export interface OpenedTestLibrary {
  manifest: TestLibraryManifest
  dir: string
  fresh: boolean
  makeMs: number
  openMs: number
}

/** Polka open on the test library `name`, its shelf listed with every book. Needs a fresh browser context (a
 *  Playwright test's own): a context that remembers a library skips the welcome screen it answers. */
export function openTestLibrary(
  page: Page,
  name: TestLibraryName,
  options?: { url?: string; cacheDir?: string; root?: string },
): Promise<OpenedTestLibrary>

export function libraryHash(manifest: TestLibraryManifest): string

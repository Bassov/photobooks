/** The big folder (`scripts/test-library.mjs`, big-folder-gate): its counts, and `buildBigFolder` making it. */
export declare const BIG_FOLDER: Record<'files' | 'photos' | 'heic', number>
type Entry = { path: string; body: number }
type Manifest = { bodies: string[]; sizes: number[]; entries: Entry[] }
export function buildBigFolder(options?: { cacheDir?: string }): {
  dir: string
  manifest: Manifest
}

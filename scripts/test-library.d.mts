/** The big folder's counts (`scripts/test-library.mjs`, big-folder-gate). */
export declare const BIG_FOLDER: {
  name: 'big-folder'
  files: number
  photos: number
  large: number
  heic: number
  raw: number
  xmp: number
  video: number
  folders: number
}

/** `manifest.json` of the made big folder: its bodies' files (in the folder's dir) and every file of the folder. */
export interface BigFolderManifest {
  version: number
  name: 'big-folder'
  bodies: string[]
  sizes: number[]
  entries: { path: string; body: number }[]
}

/** The big folder on disk at `<cacheDir>/big-folder` (made when missing or of another version). */
export function buildBigFolder(options?: {
  cacheDir?: string
  root?: string
}): { dir: string; manifest: BigFolderManifest; fresh: boolean; ms: number }

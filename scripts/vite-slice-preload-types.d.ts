import type { Plugin } from 'vite'

export interface SlicedHost {
  /** The sliced chunk: its module id ends with this path. */
  host: string
  /** Its one dynamic import that may carry CSS (module id ending). */
  styled: string
}

export interface SlicePreloadOptions {
  hosts: readonly SlicedHost[]
  /** How many of the slices' files each import adds to its preload list. */
  perImport: number
}

interface PreloadContext {
  hostId: string
  hostType: 'html' | 'js'
}

/** Plugin + `build.modulePreload.resolveDependencies` (see the .mjs doc). */
export function slicePreload(options: SlicePreloadOptions): {
  plugin: Plugin
  resolveDependencies: (
    file: string,
    deps: string[],
    context: PreloadContext,
  ) => string[]
}

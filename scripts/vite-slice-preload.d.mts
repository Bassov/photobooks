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

/** Preload list of one dynamic import in `hostId` (see the module doc). */
export function slicePreloadDeps(
  bundle: Record<string, unknown> | undefined,
  file: string,
  hostId: string,
  deps: string[],
  options: SlicePreloadOptions,
): string[]

/** Slices that pull a stylesheet: `<slice chunk> -> <css>` for each. */
export function styledSlices(
  bundle: Record<string, unknown>,
  hosts: readonly SlicedHost[],
): string[]

/** Plugin + `build.modulePreload.resolveDependencies` for sliced hosts. */
export function slicePreload(options: SlicePreloadOptions): {
  plugin: Plugin
  resolveDependencies: (
    file: string,
    deps: string[],
    context: { hostId: string; hostType: 'html' | 'js' },
  ) => string[]
}

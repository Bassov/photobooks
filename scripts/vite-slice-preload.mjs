/**
 * A module that warms its graph in slices (`src/oldTree.ts`: one `import()`
 * per slice, a task apart) would fetch each slice a round trip after the
 * last. Instead the import of the host and its first imports preload all of
 * the slices' files, a share each: the fetches run ahead of evaluation,
 * which stays sliced. The slices must carry no CSS (only the host's `styled`
 * import does): a stylesheet a slice pulled would join the page before the
 * styled chunk's and change the cascade. The build fails if one does.
 */

/**
 * @typedef {{ host: string, styled: string }} SlicedHost module ids ending
 *   these paths: the sliced chunk and its one import that may carry CSS
 * @typedef {{ hosts: readonly SlicedHost[], perImport: number }} Options
 */

/**
 * JS files the chunk `fileName` loads: itself and its static imports, deep.
 * @param {Record<string, any>} bundle
 * @param {string} fileName
 * @param {Set<string>} seen
 */
function staticClosure(bundle, fileName, seen) {
  const chunk = bundle[fileName]
  if (seen.has(fileName) || chunk?.type !== 'chunk') return seen
  seen.add(fileName)
  for (const imported of chunk.imports) staticClosure(bundle, imported, seen)
  return seen
}

/**
 * The sliced host whose chunk `fileName` is, if any.
 * @param {Record<string, any>} bundle
 * @param {string} fileName
 * @param {readonly SlicedHost[]} hosts
 */
function slicedHost(bundle, fileName, hosts) {
  const chunk = bundle[fileName]
  const facade = chunk?.type === 'chunk' ? chunk.facadeModuleId : null
  return facade ? hosts.find(({ host }) => facade.endsWith(host)) : undefined
}

/**
 * Every JS file a sliced chunk's slices load beyond the chunk itself, in the
 * order the slices (its dynamic imports, in source order) need them.
 * @param {Record<string, any>} bundle
 * @param {string} host
 */
function sliceFiles(bundle, host) {
  const files = new Set()
  for (const target of bundle[host].dynamicImports) {
    staticClosure(bundle, target, files)
  }
  for (const loaded of staticClosure(bundle, host, new Set())) {
    files.delete(loaded)
  }
  return [...files]
}

/**
 * Preload list of the dynamic import of `file` in `hostId`: Vite's `deps`,
 * plus the next `perImport` files of a sliced chunk's slices. The import of
 * the sliced chunk takes the first share, its slices the next ones in turn:
 * the fetches start within the first few tasks, and no task inserts more
 * than a share of links (a link costs its task about a millisecond).
 * @param {Record<string, any> | undefined} bundle
 * @param {string} file
 * @param {string} hostId
 * @param {string[]} deps
 * @param {Options} options
 * @returns {string[]}
 */
export function slicePreloadDeps(bundle, file, hostId, deps, options) {
  if (!bundle) return deps
  /** @type {[string, number]} */
  let share
  if (slicedHost(bundle, hostId, options.hosts)) {
    share = [hostId, bundle[hostId].dynamicImports.indexOf(file) + 1]
  } else if (slicedHost(bundle, file, options.hosts)) {
    share = [file, 0]
  } else {
    return deps
  }
  const [host, turn] = share
  const start = turn * options.perImport
  const extra = sliceFiles(bundle, host).slice(start, start + options.perImport)
  return [...new Set([...deps, ...extra])]
}

/**
 * Slices that pull a stylesheet: `<slice chunk> -> <css>` for each.
 * @param {Record<string, any>} bundle
 * @param {readonly SlicedHost[]} hosts
 * @returns {string[]}
 */
export function styledSlices(bundle, hosts) {
  const found = []
  for (const fileName of Object.keys(bundle)) {
    const spec = slicedHost(bundle, fileName, hosts)
    if (!spec) continue
    for (const target of bundle[fileName].dynamicImports) {
      if (bundle[target]?.facadeModuleId?.endsWith(spec.styled)) continue
      for (const loaded of staticClosure(bundle, target, new Set())) {
        for (const css of bundle[loaded].viteMetadata?.importedCss ?? []) {
          found.push(`${target} -> ${css}`)
        }
      }
    }
  }
  return found
}

/**
 * The plugin keeps the bundle for `resolveDependencies`
 * (`build.modulePreload`), which Vite calls from its own `generateBundle`,
 * and fails the build on a slice that pulls a stylesheet.
 * @param {Options} options
 */
export function slicePreload(options) {
  /** @type {Record<string, any> | undefined} */
  let bundle
  return {
    plugin: {
      name: 'slice-preload',
      apply: 'build',
      generateBundle: {
        order: 'pre',
        /**
         * @this {{ error: (message: string) => never }}
         * @param {unknown} _options
         * @param {Record<string, any>} output
         */
        handler(_options, output) {
          bundle = output
          const styled = styledSlices(output, options.hosts)
          if (styled.length > 0) {
            this.error(
              `a slice pulls a stylesheet (keep CSS in the styled import): ${styled.join(', ')}`,
            )
          }
        },
      },
    },
    /**
     * @param {string} file
     * @param {string[]} deps
     * @param {{ hostId: string }} context
     */
    resolveDependencies: (file, deps, { hostId }) =>
      slicePreloadDeps(bundle, file, hostId, deps, options),
  }
}

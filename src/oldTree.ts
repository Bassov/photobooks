/**
 * The present tree's module graph in slices that carry no CSS, deepest first,
 * evaluated before `oldTreeMount` (the tree's chunk, its CSS in the order one
 * import gives it). One `import()` of the whole graph evaluates every module
 * in a single task (~200 ms on CI); a slice evaluates only what the earlier
 * ones left, in its own task. The build makes each slice's import preload the
 * whole tree (`scripts/vite-slice-preload.mjs`): one round trip, not one per
 * slice.
 */
export const OLD_TREE_SLICES: readonly (() => Promise<unknown>)[] = [
  () => import('react-dom/client'),
  () => import('exifr'),
  // the document's zod schemas are built at module load
  () => import('./core/print/profileSchema'),
  () => import('./core/schema'),
  () => import('./editor/bookStore'),
  () => import('./editor/projectSession'),
  () => import('./editor/session/browserProjectSessionPlatform'),
  // react-aria's shared core first (its locale probe runs at module load)
  () => import('react-aria-components/I18nProvider'),
  () => import('react-aria-components/Collection'),
  () => import('react-aria-components/ListBox'),
  () => import('react-aria-components/Menu'),
  () =>
    Promise.all([
      import('react-aria-components/Select'),
      import('react-aria-components/Dialog'),
      import('react-aria-components/Tooltip'),
      import('react-aria-components/NumberField'),
    ]),
  // tailwind-merge builds its tables on the first merge: here, not in the
  // first render
  () => import('./ui/cn').then(({ cn }) => cn('p-0', 'p-1')),
]

/** A macrotask: the browser may paint and run input between two slices. */
export function nextTask(): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, 0)
  })
}

/** The present interface: the slices a task apart, then `oldTreeMount`. */
export async function mountOldTree(
  yieldTask: () => Promise<void> = nextTask,
): Promise<void> {
  // A task before each import: a preloaded module evaluates in the task that
  // asks for it, so without one it would join the previous slice's (or the
  // caller's) task.
  for (const slice of OLD_TREE_SLICES) {
    await yieldTask()
    await slice()
  }
  await yieldTask()
  const { mountOldTreeNow } = await import('./oldTreeMount')
  mountOldTreeNow()
}

import { describe, expect, it, vi } from 'vitest'

const mountOldTreeNow = vi.fn()
vi.mock('./oldTreeMount', () => ({ mountOldTreeNow }))

const { OLD_TREE_SLICES, mountOldTree, nextTask } = await import('./oldTree')

describe('mountOldTree', () => {
  it('evaluates the slices a task apart, then mounts the tree', async () => {
    // Arrange
    mountOldTreeNow.mockClear()
    const yieldTask = vi.fn(() => Promise.resolve())

    // Act
    await mountOldTree(yieldTask)

    // Assert: a task before each slice and before the mount
    expect(yieldTask).toHaveBeenCalledTimes(OLD_TREE_SLICES.length + 1)
    expect(mountOldTreeNow).toHaveBeenCalledOnce()
    const lastYield = yieldTask.mock.invocationCallOrder.at(-1) ?? 0
    expect(mountOldTreeNow.mock.invocationCallOrder[0]).toBeGreaterThan(
      lastYield,
    )
  }, 20_000)

  it('waits for each task before going on', async () => {
    mountOldTreeNow.mockClear()
    let release = (): void => undefined
    const yieldTask = vi.fn(
      () =>
        new Promise<void>((resolve) => {
          release = resolve
        }),
    )

    const mounted = mountOldTree(yieldTask)
    await new Promise((resolve) => setTimeout(resolve, 0))

    expect(yieldTask).toHaveBeenCalledOnce()
    expect(mountOldTreeNow).not.toHaveBeenCalled()
    for (let i = 0; i <= OLD_TREE_SLICES.length; i++) {
      release()
      await vi.waitFor(() => {
        expect(yieldTask.mock.calls.length).toBeGreaterThan(
          Math.min(i + 1, OLD_TREE_SLICES.length),
        )
      })
    }
    await mounted
    expect(mountOldTreeNow).toHaveBeenCalledOnce()
  }, 20_000)

  it('yields a macrotask by default', async () => {
    mountOldTreeNow.mockClear()

    await mountOldTree()

    expect(mountOldTreeNow).toHaveBeenCalledOnce()
  }, 20_000)
})

describe('OLD_TREE_SLICES', () => {
  it('loads the CSS-free parts of the tree, deepest first', async () => {
    // Arrange: a fresh module, so its slice list is built inside this test
    vi.resetModules()
    const fresh = await import('./oldTree')
    const expected = [
      await import('react-dom/client'),
      await import('exifr'),
      await import('./core/print/profileSchema'),
      await import('./core/schema'),
      await import('./editor/bookStore'),
      await import('./editor/projectSession'),
      await import('./editor/session/browserProjectSessionPlatform'),
      await import('react-aria-components/I18nProvider'),
      await import('react-aria-components/Collection'),
      await import('react-aria-components/ListBox'),
      await import('react-aria-components/Menu'),
      [
        await import('react-aria-components/Select'),
        await import('react-aria-components/Dialog'),
        await import('react-aria-components/Tooltip'),
        await import('react-aria-components/NumberField'),
      ],
      // the first merge, which builds tailwind-merge's tables
      'p-1',
    ]

    // Act
    const loaded = []
    for (const slice of fresh.OLD_TREE_SLICES) loaded.push(await slice())

    // Assert
    expect(loaded).toHaveLength(expected.length)
    loaded.forEach((part, i) => {
      if (Array.isArray(part)) {
        expect(part).toHaveLength(4)
        part.forEach((module, j) => {
          expect(module).toBe((expected[i] as unknown[])[j])
        })
      } else {
        expect(part).toBe(expected[i])
      }
    })
  }, 20_000)
})

describe('nextTask', () => {
  it('resolves after the microtasks, in a later task', async () => {
    const done = vi.fn()

    void nextTask().then(done)
    await Promise.resolve()
    await Promise.resolve()

    expect(done).not.toHaveBeenCalled()
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(done).toHaveBeenCalledOnce()
  })
})

import * as fc from 'fast-check'

type AssertArgs = Parameters<typeof fc.assert>

/**
 * `fc.assert` as a Promise the test returns, so vitest waits for the run
 * whether `fc.assert` gives `void` (fast-check 4) or a Promise (fast-check 5).
 * The property, its params and so its `numRuns` / `seed` pass through as is.
 */
export async function assertProperty(...args: AssertArgs): Promise<void> {
  await fc.assert(...args)
}

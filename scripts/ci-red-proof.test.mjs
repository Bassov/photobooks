import { expect, it } from 'vitest'

// Draft-PR proof for #1560 (do not merge): a unit test that fails in CI only
// must turn the aggregate `checks` red through the `unit` job.
it('fails only in CI (red-state proof)', () => {
  expect(process.env.CI).toBeUndefined()
})

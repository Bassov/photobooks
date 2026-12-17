import { render, screen } from '@testing-library/react'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { createRootTree } from './rootTree'

vi.mock('../App', () => ({
  default: function MockApp() {
    return <div data-testid="mock-app">app</div>
  },
}))

describe('createRootTree', () => {
  // The specimen is a lazy chunk: transform it once, before the test waits
  // for it (a loaded host spent the 5 s test budget on the transform).
  beforeAll(async () => {
    await import('./SpecimenPage')
  })

  it('renders the specimen page for ?specimen', async () => {
    render(createRootTree('?specimen'))
    expect(
      await screen.findByTestId('specimen', undefined, { timeout: 10_000 }),
    ).toBeTruthy()
  })

  it('renders App otherwise', () => {
    render(createRootTree(''))
    expect(screen.getByTestId('mock-app')).toBeTruthy()
  })
})

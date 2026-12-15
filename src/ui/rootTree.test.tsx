import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { createRootTree } from './rootTree'

vi.mock('../App', () => ({
  default: function MockApp() {
    return <div data-testid="mock-app">app</div>
  },
}))

describe('createRootTree', () => {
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

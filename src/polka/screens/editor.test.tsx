import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'

vi.mock('../editor/EditorScreen', () => ({
  EditorScreen: () => <p>The new editor</p>,
}))

const { EditorScreen } = await import('./editor')

afterEach(cleanup)

it('surface editor mounts the new editor', () => {
  render(<EditorScreen />)
  expect(screen.getByText('The new editor')).toBeTruthy()
})

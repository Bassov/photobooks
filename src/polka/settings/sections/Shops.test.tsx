import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { genericPrintProfile } from '../../../core'
import {
  getPrintProfilesState,
  resetPrintProfilesForTests,
  savePrintProfile,
} from '../../../editor/printProfilesStore'
import { Shops } from './Shops'

afterEach(() => {
  cleanup()
  resetPrintProfilesForTests()
})

const own = () => screen.getByRole('grid', { name: 'Your print shops' })
const builtIn = () => screen.getByRole('grid', { name: 'Built-in print shops' })
const selected = () =>
  within(own())
    .getAllByRole('row')
    .filter((row) => row.getAttribute('aria-selected') === 'true')
    .map((row) => row.querySelector('.pk-li-name')?.textContent)

describe('Print shops section', () => {
  it('PS02: Generic built in, the none line when none of one’s own', () => {
    render(<Shops />)
    expect(within(builtIn()).getAllByRole('row')).toHaveLength(1)
    expect(builtIn().textContent).toContain('Generic')
    expect(builtIn().textContent).toContain(
      'Bleed 3 mm, safe 5 mm, 20–120 pages',
    )
    expect(
      screen.getByText(
        'None yet. Duplicate a built-in shop, or start a new one.',
      ),
    ).toBeTruthy()
  })

  it('lists one’s own in saved order with their facts; the first is picked', () => {
    const generic = genericPrintProfile()
    act(() => {
      savePrintProfile({
        ...generic,
        id: 'custom-a',
        name: 'Lab',
        bleedMinMm: 3.175,
        bleedMaxMm: 3.175,
      })
      savePrintProfile({ ...generic, id: 'custom-b', name: 'Shop B' })
    })
    render(<Shops />)
    const rows = within(own()).getAllByRole('row')
    expect(rows.map((row) => row.getAttribute('data-key'))).toEqual([
      'custom-a',
      'custom-b',
    ])
    expect(rows[0]?.textContent).toContain('Bleed 3.175 mm')
    expect(selected()).toEqual(['Lab'])
  })

  it('S9: Duplicate twice makes Generic copy, Generic copy 2, the last picked', () => {
    render(<Shops />)
    const duplicate = screen.getByRole('button', { name: 'Duplicate Generic' })
    fireEvent.click(duplicate)
    fireEvent.click(duplicate)
    expect(getPrintProfilesState().customs.map((p) => p.name)).toEqual([
      'Generic copy',
      'Generic copy 2',
    ])
    expect(selected()).toEqual(['Generic copy 2'])
  })

  it('PS06: New print shop is saved at once and picked; a row picks', () => {
    render(<Shops />)
    const create = screen.getByRole('button', { name: 'New print shop' })
    fireEvent.click(create)
    fireEvent.click(create)
    expect(getPrintProfilesState().customs.map((p) => p.name)).toEqual([
      'New print shop',
      'New print shop 2',
    ])
    expect(selected()).toEqual(['New print shop 2'])
    fireEvent.click(
      within(own()).getByText('New print shop', { selector: '.pk-li-name' }),
    )
    expect(selected()).toEqual(['New print shop'])
  })
})

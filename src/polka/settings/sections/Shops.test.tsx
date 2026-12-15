import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { genericPrintProfile, type PrintProfile } from '../../../core'
import {
  getPrintProfilesState,
  resetPrintProfilesForTests,
  savePrintProfile,
  setDefaultPrintProfileId as pickForNewForTest,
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

/** The section in the page's grid, where its card stands (`.pk-set-card`). */
function renderPage() {
  return render(
    <section className="pk-set">
      <div className="pk-set-col">
        <Shops />
      </div>
    </section>,
  )
}

const card = () => document.querySelector<HTMLElement>('.pk-set > .pk-set-card')
const field = (label: string) =>
  within(card() ?? document.body).getByRole('textbox', {
    name: label,
  })
const lab = (spine?: PrintProfile['spine']) => ({
  ...genericPrintProfile(),
  id: 'custom-a',
  name: 'Lab',
  ...(spine ? { spine } : {}),
})
const saved = () => getPrintProfilesState().customs[0]

/** Types `value` into the field and leaves it (React Aria's number field hands it over on blur). */
function typeAndLeave(label: string, value: string) {
  const input = field(label)
  act(() => {
    input.focus()
  })
  fireEvent.change(input, { target: { value } })
  act(() => {
    input.blur()
  })
}

describe('Print shops: the picked shop’s card (P44b)', () => {
  it('no shop of one’s own: no card', () => {
    renderPage()
    expect(card()).toBeNull()
  })

  it('S3: a 0 is not kept, the kit’s sentence stays; 150 is written at once', () => {
    act(() => {
      savePrintProfile(lab())
    })
    renderPage()
    expect(card()?.textContent).toContain('Lab')
    typeAndLeave('Smallest page side', '0')
    expect(card()?.textContent).toContain('Enter a number above 0.')
    expect(saved()?.trimMinMm).toBe(genericPrintProfile().trimMinMm)
    typeAndLeave('Smallest page side', '150')
    expect(saved()?.trimMinMm).toBe(150)
    expect(card()?.textContent).not.toContain('Enter a number above 0.')
    expect(saved()?.coverBleedMm).toBe(genericPrintProfile().coverBleedMm)
  })

  it('a table spine: a number typed comes back, the table saved untouched', () => {
    const spine: PrintProfile['spine'] = {
      width: { kind: 'table', rows: [{ maxPages: 200, widthMm: 11 }] },
      manualOverride: false,
    }
    act(() => {
      savePrintProfile(lab(spine))
    })
    renderPage()
    expect(document.activeElement).toBe(document.body)
    typeAndLeave('Spine base', '12')
    expect(field('Spine base')).toHaveProperty('value', '11')
    expect(saved()?.spine).toEqual(spine)
    // left for no field: focus is put nowhere
    expect(document.activeElement).toBe(document.body)
    // Enter: the kept number back, focus stays in its field
    const input = field('Spine per page')
    act(() => {
      input.focus()
    })
    fireEvent.change(input, { target: { value: '0.2' } })
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(field('Spine per page')).toHaveProperty('value', '0')
    expect(document.activeElement).toBe(field('Spine per page'))
    expect(saved()?.spine).toEqual(spine)
  })

  it('the card’s "…": Duplicate picks the copy, Delete… of the default falls back to Generic', () => {
    act(() => {
      savePrintProfile(lab())
      pickForNewForTest('custom-a')
    })
    renderPage()
    fireEvent.click(
      screen.getByRole('button', { name: 'Rename, Duplicate, Delete…' }),
    )
    fireEvent.click(screen.getByRole('menuitem', { name: 'Duplicate' }))
    expect(getPrintProfilesState().customs.map((p) => p.name)).toEqual([
      'Lab',
      'Lab copy',
    ])
    expect(selected()).toEqual(['Lab copy'])
    fireEvent.click(within(own()).getByText('Lab', { selector: '.pk-li-name' }))
    fireEvent.click(
      screen.getByRole('button', { name: 'Rename, Duplicate, Delete…' }),
    )
    fireEvent.click(screen.getByRole('menuitem', { name: 'Delete…' }))
    const ask = screen.getByRole('alertdialog')
    expect(ask.textContent).toContain('Delete “Lab”?')
    expect(ask.textContent).toContain('New books will start with Generic.')
    fireEvent.click(
      within(ask).getByRole('button', { name: 'Delete print shop' }),
    )
    expect(getPrintProfilesState()).toMatchObject({ defaultId: 'generic' })
    expect(getPrintProfilesState().customs.map((p) => p.name)).toEqual([
      'Lab copy',
    ])
    expect(selected()).toEqual(['Lab copy'])
  })

  it('PS07: Delete… of a shop not the default: one sentence, the next of one’s own picked', () => {
    act(() => {
      savePrintProfile({ ...lab(), id: 'a', name: 'A' })
      savePrintProfile({ ...lab(), id: 'b', name: 'B' })
      savePrintProfile({ ...lab(), id: 'c', name: 'C' })
    })
    renderPage()
    fireEvent.click(within(own()).getByText('B', { selector: '.pk-li-name' }))
    fireEvent.click(
      screen.getByRole('button', { name: 'Rename, Duplicate, Delete…' }),
    )
    fireEvent.click(screen.getByRole('menuitem', { name: 'Delete…' }))
    const ask = screen.getByRole('alertdialog')
    expect(ask.querySelector('p')?.textContent).toBe(
      'Books that use it keep its numbers.',
    )
    fireEvent.click(
      within(ask).getByRole('button', { name: 'Delete print shop' }),
    )
    expect(getPrintProfilesState().customs.map((p) => p.id)).toEqual(['a', 'c'])
    expect(selected()).toEqual(['C'])
  })

  it('a new shop’s card drawn again does not take the name in hand again', () => {
    renderPage()
    fireEvent.click(screen.getByRole('button', { name: 'New print shop' }))
    fireEvent.keyDown(field('Name'), { key: 'Escape' })
    expect(card()?.querySelector('.pk-shop-namefld')).toBeNull()
    // a number past the schema's whole numbers: the kit passes it, nothing is written, the card is drawn again
    typeAndLeave('Most', String(2 ** 60))
    expect(field('Most')).toHaveProperty('value', '120')
    expect(card()?.querySelector('.pk-shop-namefld')).toBeNull()
    expect(saved()?.pageCount.max).toBe(120)
  })

  it('PS05: Rename in place, at most 60 letters; empty keeps the name', () => {
    act(() => {
      savePrintProfile(lab())
    })
    renderPage()
    const rename = (name: string) => {
      fireEvent.click(
        screen.getByRole('button', { name: 'Rename, Duplicate, Delete…' }),
      )
      fireEvent.click(screen.getByRole('menuitem', { name: 'Rename' }))
      const input = field('Name')
      expect(input.getAttribute('maxlength')).toBe('60')
      fireEvent.change(input, { target: { value: name } })
      fireEvent.keyDown(input, { key: 'Enter' })
    }
    rename('Printer')
    expect(saved()?.name).toBe('Printer')
    rename('  ')
    expect(saved()?.name).toBe('Printer')
  })

  it('PS06: New print shop opens with its name in hand', () => {
    renderPage()
    fireEvent.click(screen.getByRole('button', { name: 'New print shop' }))
    expect(field('Name')).toHaveProperty('value', 'New print shop')
  })
})

import { describe, expect, it } from 'vitest'
import { isTypingTarget, shouldDeferChromeSpacePan } from './isTypingTarget'

describe('isTypingTarget', () => {
  it('detects text inputs, textarea, and contenteditable', () => {
    expect(isTypingTarget(null)).toBe(false)
    expect(isTypingTarget(document.createTextNode('x'))).toBe(false)

    const input = document.createElement('input')
    input.type = 'text'
    expect(isTypingTarget(input)).toBe(true)
    input.type = 'checkbox'
    expect(isTypingTarget(input)).toBe(false)
    input.type = 'file'
    expect(isTypingTarget(input)).toBe(false)

    const area = document.createElement('textarea')
    expect(isTypingTarget(area)).toBe(true)

    const editable = document.createElement('div')
    editable.contentEditable = 'true'
    expect(isTypingTarget(editable)).toBe(true)
    editable.contentEditable = 'false'
    expect(isTypingTarget(editable)).toBe(false)

    const div = document.createElement('div')
    expect(isTypingTarget(div)).toBe(false)
  })

  it.each([
    ['text', true],
    ['search', true],
    ['number', true],
    ['email', true],
    ['tel', true],
    ['password', true],
    ['date', true],
    ['button', false],
    ['checkbox', false],
    ['color', false],
    ['file', false],
    ['hidden', false],
    ['image', false],
    ['radio', false],
    ['range', false],
    ['reset', false],
    ['submit', false],
  ])('treats an input of type %s as typing: %s', (type, typing) => {
    const input = document.createElement('input')
    input.type = type
    expect(isTypingTarget(input)).toBe(typing)
  })

  it('treats a select and its options as typing', () => {
    const select = document.createElement('select')
    const option = document.createElement('option')
    select.append(option)
    expect(isTypingTarget(select)).toBe(true)
    expect(isTypingTarget(option)).toBe(true)
  })

  it('treats a React Aria Select’s trigger and its open list as typing', () => {
    const trigger = document.createElement('button')
    trigger.setAttribute('aria-haspopup', 'listbox')
    const value = document.createElement('span')
    trigger.append(value)
    expect(isTypingTarget(trigger)).toBe(true)
    expect(isTypingTarget(value)).toBe(true)

    const pop = document.createElement('div')
    pop.setAttribute('data-trigger', 'Select')
    const option = document.createElement('div')
    option.setAttribute('role', 'option')
    pop.append(option)
    expect(isTypingTarget(option)).toBe(true)

    // a menu's button and a menu's popover are not a Select
    const menuBtn = document.createElement('button')
    menuBtn.setAttribute('aria-haspopup', 'true')
    expect(isTypingTarget(menuBtn)).toBe(false)
    const menuPop = document.createElement('div')
    menuPop.setAttribute('data-trigger', 'MenuTrigger')
    const item = document.createElement('div')
    menuPop.append(item)
    expect(isTypingTarget(item)).toBe(false)
  })

  it('treats anything inside an editable host as typing', () => {
    const host = document.createElement('div')
    host.setAttribute('contenteditable', '')
    const child = document.createElement('span')
    const island = document.createElement('b')
    island.setAttribute('contenteditable', 'false')
    const inIsland = document.createElement('i')
    island.append(inIsland)
    host.append(child, island)
    expect(isTypingTarget(host)).toBe(true)
    expect(isTypingTarget(child)).toBe(true)
    expect(isTypingTarget(island)).toBe(false)
    expect(isTypingTarget(inIsland)).toBe(false)
    host.setAttribute('contenteditable', 'plaintext-only')
    expect(isTypingTarget(child)).toBe(true)
  })

  it('does not treat buttons or SVG as typing', () => {
    expect(isTypingTarget(document.createElement('button'))).toBe(false)
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
    expect(isTypingTarget(svg)).toBe(false)
  })

  it('defers chrome Space pan for filmstrip and activatable controls', () => {
    expect(shouldDeferChromeSpacePan(null)).toBe(false)
    const text = document.createElement('input')
    text.type = 'text'
    expect(shouldDeferChromeSpacePan(text)).toBe(true)
    const radio = document.createElement('input')
    radio.type = 'radio'
    expect(shouldDeferChromeSpacePan(radio)).toBe(true)
    const checkbox = document.createElement('input')
    checkbox.type = 'checkbox'
    expect(shouldDeferChromeSpacePan(checkbox)).toBe(true)
    const range = document.createElement('input')
    range.type = 'range'
    expect(shouldDeferChromeSpacePan(range)).toBe(false)
    const film = document.createElement('div')
    film.dataset.testid = 'filmstrip'
    const tile = document.createElement('div')
    film.appendChild(tile)
    expect(shouldDeferChromeSpacePan(tile)).toBe(true)
    const btn = document.createElement('button')
    expect(shouldDeferChromeSpacePan(btn)).toBe(true)
    expect(shouldDeferChromeSpacePan(document.createElement('div'))).toBe(false)
  })
})

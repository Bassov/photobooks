import { describe, expect, it } from 'vitest'
import {
  isTitleAlone,
  itemAt,
  keyAction,
  spreadItems,
  type ItemBox,
} from './itemsModel'
import { HEAD, masterBook, run } from './testing/itemsBook'

function need<T>(value: T | null | undefined): T {
  if (value === undefined || value === null) throw new Error('missing')
  return value
}

const summary = (items: readonly ItemBox[]) =>
  items.map(
    (i) => `${i.id} ${i.parentItemId} ${i.thing} ${i.side} ${String(i.own)}`,
  )

describe('spreadItems', () => {
  it("lists the master's texts at the engine's boxes, then its page numbers, named and sided", () => {
    const items = need(spreadItems(masterBook(), 's2'))
    expect(items.letter).toBe('A')
    expect(items.pages).toBe('2–3')
    expect(items.widthMm).toBe(400)
    expect(items.heightMm).toBe(150)
    expect(summary(items.items)).toEqual([
      'head head head r false',
      'note note text l false',
      'parent-1-pn-l parent-1-pn-l number l false',
      'parent-1-pn-r parent-1-pn-r number r false',
    ])
    expect(items.items[0]?.rect).toEqual(HEAD)
    expect(items.items[0]?.rotation).toBe(0)
  })

  it('a copy is the spread’s own and its master’s item goes; a hidden item is none', () => {
    const book = run(
      masterBook(),
      {
        type: 'overrideParentFrame',
        spreadId: 's2',
        parentFrameId: 'head',
        id: 'c1',
      },
      { type: 'hideParentItem', spreadId: 's2', parentItemId: 'note' },
      {
        type: 'overrideParentFrame',
        spreadId: 's2',
        parentFrameId: 'parent-1-pn-l',
        id: 'c2',
      },
    )
    const items = need(spreadItems(book, 's2'))
    expect(summary(items.items)).toEqual([
      // the copies by the engine's paint order (the page number's copy lies lowest)
      'c2 parent-1-pn-l number l true',
      'c1 head head r true',
      'parent-1-pn-r parent-1-pn-r number r false',
    ])
  })

  it('with the numbers off a copied page number is no item, and comes back with them', () => {
    const copied = run(masterBook(), {
      type: 'overrideParentFrame',
      spreadId: 's2',
      parentFrameId: 'parent-1-pn-r',
      id: 'c3',
    })
    const off = run(copied, {
      type: 'setParentPageNumbers',
      parentId: 'parent-1',
      position: null,
    })
    expect(summary(need(spreadItems(off, 's2')).items)).toEqual([
      'head head head r false',
      'note note text l false',
    ])
    const on = run(off, {
      type: 'setParentPageNumbers',
      parentId: 'parent-1',
      position: 'outer',
    })
    expect(summary(need(spreadItems(on, 's2')).items)).toContain(
      'c3 parent-1-pn-r number r true',
    )
  })

  it('a lone Polka `Title` ({bookTitle}) is a running head like the old {title}; more words are a Text (M347)', () => {
    const asHead = run(masterBook(), {
      type: 'editText',
      spreadId: 'parent-1',
      frameId: 'head',
      text: ' {bookTitle} ',
    })
    expect(need(spreadItems(asHead, 's2')).items[0]?.thing).toBe('head')
    expect(isTitleAlone('{title}')).toBe(true)
    expect(isTitleAlone('{bookTitle} · 2026')).toBe(false)
    expect(isTitleAlone('{caption}')).toBe(false)
  })

  it('a text whose words are more than the title is a Text; a single first page sides its items right', () => {
    const book = run(masterBook(), {
      type: 'editText',
      spreadId: 'parent-1',
      frameId: 'head',
      text: '{title} · 2026',
    })
    expect(need(spreadItems(book, 's2')).items[0]?.thing).toBe('text')
    const first = need(spreadItems(masterBook(), 's1'))
    expect(first.widthMm).toBe(200)
    expect(
      first.items.filter((i) => i.thing !== 'number').map((i) => i.side),
    ).toEqual(['r', 'r'])
    const last = need(spreadItems(masterBook(), 's4'))
    expect(
      last.items.filter((i) => i.thing !== 'number').map((i) => i.side),
    ).toEqual(['l', 'l'])
  })

  it('the spread’s own texts are no items; a copied text stays with the numbers off; a box on the fold is the right page’s', () => {
    const book = run(
      masterBook(),
      {
        type: 'addTextFrame',
        spreadId: 's2',
        rect: { x: 10, y: 10, width: 20, height: 10 },
        id: 'mine',
      },
      {
        type: 'overrideParentFrame',
        spreadId: 's2',
        parentFrameId: 'note',
        id: 'c1',
      },
      { type: 'setParentPageNumbers', parentId: 'parent-1', position: null },
      {
        type: 'addTextFrame',
        spreadId: 'parent-1',
        rect: { x: 170, y: 50, width: 60, height: 10 },
        id: 'fold',
      },
      {
        type: 'addTextFrame',
        spreadId: 'parent-1',
        rect: { x: 150, y: 70, width: 40, height: 10 },
        id: 'near',
      },
    )
    expect(summary(need(spreadItems(book, 's2')).items)).toEqual([
      'head head head r false',
      'fold fold text r false',
      'near near text l false',
      'c1 note text l true',
    ])
  })

  it('none for a spread that takes no master or is not in the book', () => {
    const book = run(masterBook(), {
      type: 'setSpreadParent',
      spreadId: 's2',
      parentId: null,
    })
    expect(spreadItems(book, 's2')).toBeNull()
    expect(spreadItems(book, 'nope')).toBeNull()
    expect(spreadItems(book, 'parent-1')).toBeNull()
  })
})

const box = (id: string, own: boolean, x: number): ItemBox => ({
  id,
  parentItemId: id,
  thing: 'text',
  side: 'l',
  rect: { x, y: 0, width: 10, height: 10 },
  rotation: 0,
  own,
})

describe('itemAt', () => {
  const items = [box('m', false, 0), box('c1', true, 5), box('c2', true, 8)]

  it('takes the top copy first, then the master’s item, edges in', () => {
    expect(itemAt(items, { x: 9, y: 5 })?.id).toBe('c2')
    expect(itemAt(items, { x: 6, y: 5 })?.id).toBe('c1')
    expect(itemAt(items, { x: 2, y: 5 })?.id).toBe('m')
    expect(itemAt(items, { x: 0, y: 0 })?.id).toBe('m')
    expect(itemAt(items, { x: 18, y: 10 })?.id).toBe('c2')
  })

  it('none outside every box', () => {
    expect(itemAt(items, { x: 18.01, y: 5 })).toBeNull()
    expect(itemAt(items, { x: 5, y: 10.01 })).toBeNull()
    expect(itemAt(items, { x: -0.01, y: 5 })).toBeNull()
    expect(itemAt(items, { x: 5, y: -0.01 })).toBeNull()
  })
})

describe('keyAction', () => {
  const copies = new Set(['c1', 'c2'])
  const key = (k: string, shiftKey = false) => ({ key: k, shiftKey })

  it('Del and Backspace on copies only are swallowed; with an own frame picked they are the editor’s', () => {
    expect(keyAction(key('Delete'), ['c1'], copies, null)).toBe(true)
    expect(keyAction(key('Backspace'), ['c1', 'c2'], copies, null)).toBe(true)
    expect(keyAction(key('Delete'), ['c1', 'f1'], copies, null)).toBeNull()
    expect(keyAction(key('Delete'), [], copies, 'm')).toBeNull()
  })

  it('Shift F10 and the menu key open the one picked copy’s menu, else the item under the pointer', () => {
    expect(keyAction(key('F10', true), ['c1'], copies, 'm')).toBe('c1')
    expect(keyAction(key('ContextMenu'), [], copies, 'm')).toBe('m')
    expect(keyAction(key('ContextMenu'), [], copies, null)).toBeNull()
    expect(keyAction(key('F10', true), ['c1', 'c2'], copies, 'm')).toBeNull()
    expect(keyAction(key('F10', true), ['f1'], copies, 'm')).toBeNull()
    expect(keyAction(key('F10'), [], copies, 'm')).toBeNull()
    expect(keyAction(key('a', true), ['c1'], copies, 'm')).toBeNull()
  })
})

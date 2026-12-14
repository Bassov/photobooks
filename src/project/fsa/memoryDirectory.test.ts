import { describe, expect, it } from 'vitest'

import { createMemoryDirectory, readMemoryFileText } from './memoryDirectory'

describe('createMemoryDirectory', () => {
  it('keeps bytes as written and reads text and bytes either way', async () => {
    const root = createMemoryDirectory()
    const file = await root.getFile('font.ttf', { create: true })
    const bytes = new Uint8Array([104, 105])
    await file.writeBytes(bytes)
    bytes[0] = 0
    const read = await file.getBytes()
    expect(read).toEqual(new Uint8Array([104, 105]))
    read[1] = 0
    expect(await file.getBytes()).toEqual(new Uint8Array([104, 105]))
    expect(await file.getText()).toBe('hi')

    await file.writeText('hé')
    expect(await file.getBytes()).toEqual(new TextEncoder().encode('hé'))
  })

  it('round-trips a string through writeText and getText', async () => {
    const root = createMemoryDirectory()
    const file = await root.getFile('note.txt', { create: true })
    const before = await file.getLastModifiedMs()
    await file.writeText('hello')
    const after = await file.getLastModifiedMs()

    const text = await readMemoryFileText(root, ['note.txt'])
    expect(text).toBe('hello')
    expect(after).toBeGreaterThanOrEqual(before)
  })
})

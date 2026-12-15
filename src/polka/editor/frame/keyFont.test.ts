import { afterEach, describe, expect, it, vi } from 'vitest'
import { loadKeyFont } from './keyFont'

const load = vi.fn(() => Promise.resolve([]))

afterEach(() => {
  document.documentElement.style.removeProperty('--font-code')
  load.mockReset()
  load.mockImplementation(() => Promise.resolve([]))
  Reflect.deleteProperty(document, 'fonts')
})

function withFonts() {
  Object.defineProperty(document, 'fonts', {
    configurable: true,
    value: { load },
  })
}

describe('loadKeyFont', () => {
  it('loads the keys’ face (500 11px --font-code) with the keys’ glyphs', () => {
    withFonts()
    document.documentElement.style.setProperty(
      '--font-code',
      '"Geist Mono", monospace',
    )
    loadKeyFont()
    expect(load).toHaveBeenCalledWith(
      '500 11px "Geist Mono", monospace',
      'Ctrl Shift ZS',
    )
  })

  it('no code face named, or no font loading: nothing to do', () => {
    withFonts()
    loadKeyFont()
    expect(load).not.toHaveBeenCalled()
    Reflect.deleteProperty(document, 'fonts')
    document.documentElement.style.setProperty('--font-code', 'monospace')
    expect(() => {
      loadKeyFont()
    }).not.toThrow()
  })

  it('a face that fails to load leaves the fallback, no error', async () => {
    withFonts()
    load.mockImplementation(() => Promise.reject(new Error('network')))
    document.documentElement.style.setProperty('--font-code', 'monospace')
    loadKeyFont()
    await Promise.resolve()
    expect(load).toHaveBeenCalledTimes(1)
  })
})

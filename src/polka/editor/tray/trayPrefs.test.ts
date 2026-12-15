import { afterEach, describe, expect, it, vi } from 'vitest'
import { defaultTile } from '../../kitFrame'
import {
  readTrayTile,
  tileOfStyle,
  TRAY_KEY,
  trayParts,
  winForTile,
  writeTrayTile,
} from './trayPrefs'

afterEach(() => {
  localStorage.clear()
  vi.restoreAllMocks()
})

describe('trayPrefs', () => {
  it('keeps the tile under the new key and forgets it', () => {
    expect(TRAY_KEY).toBe('photobooks.polka.tray.v1')
    expect(readTrayTile()).toBeNull()
    writeTrayTile(80.5)
    expect(localStorage.getItem(TRAY_KEY)).toBe('{"tile":80.5}')
    expect(readTrayTile()).toBe(80.5)
    writeTrayTile(null)
    expect(localStorage.getItem(TRAY_KEY)).toBeNull()
  })

  it('clamps to the kit range and drops what is not a number', () => {
    writeTrayTile(400)
    expect(readTrayTile()).toBe(104)
    localStorage.setItem(TRAY_KEY, '{"tile":20}')
    expect(readTrayTile()).toBe(56)
    localStorage.setItem(TRAY_KEY, '{"tile":"80"}')
    expect(readTrayTile()).toBeNull()
    localStorage.setItem(TRAY_KEY, 'not json')
    expect(readTrayTile()).toBeNull()
    localStorage.setItem(TRAY_KEY, 'null')
    expect(readTrayTile()).toBeNull()
    localStorage.setItem(TRAY_KEY, '{"tile":null}')
    expect(readTrayTile()).toBeNull()
  })

  it('leaves the tray as it is when the storage refuses', () => {
    const refusing = {
      getItem: () => {
        throw new Error('denied')
      },
      setItem: () => {
        throw new Error('full')
      },
      removeItem: () => {
        throw new Error('denied')
      },
    } as unknown as Storage
    expect(readTrayTile(refusing)).toBeNull()
    expect(() => {
      writeTrayTile(80, refusing)
    }).not.toThrow()
    expect(() => {
      writeTrayTile(null, refusing)
    }).not.toThrow()
  })

  it('gives the window whose default tile is just under the kept one', () => {
    for (const tile of [56, 72, 83.9, 104]) {
      const got = defaultTile(winForTile(tile))
      expect(got).toBeLessThanOrEqual(tile)
      expect(tile - got).toBeLessThan(0.002)
      expect(Math.ceil(got + 33)).toBe(Math.ceil(tile + 33 - 1e-9))
    }
  })

  it('finds the footer and the kit tray around the host marker', () => {
    const footer = document.createElement('footer')
    const marker = document.createElement('span')
    const inner = document.createElement('div')
    inner.className = 'pk-tray'
    const wrap = document.createElement('div')
    wrap.append(inner)
    footer.append(marker, wrap)
    expect(() => trayParts(marker)).toThrow('the tray host stands in a footer')
    const tray = document.createElement('div')
    tray.className = 'pk-tray'
    footer.append(tray)
    expect(trayParts(marker).footer).toBe(footer)
    expect(trayParts(marker).tray).toBe(tray)
    expect(() => trayParts(null)).toThrow('the tray host stands in a footer')
    expect(() => trayParts(document.createElement('span'))).toThrow(
      'the tray host stands in a footer',
    )
  })

  it('reads the tile of a root style', () => {
    expect(tileOfStyle('72px')).toBe(72)
    expect(tileOfStyle(' 80.25px')).toBe(80.25)
    expect(tileOfStyle('')).toBeNull()
  })
})

import { describe, expect, it } from 'vitest'
import { iconGlyph, type GlyphName } from './iconGlyphs'

const NAMES: readonly GlyphName[] = ['lock', 'warning', 'unlink2']

describe('iconGlyph', () => {
  it('draws each glyph from tagged nodes that carry their attributes', () => {
    for (const name of NAMES) {
      const nodes = iconGlyph(name)
      expect(nodes.length).toBeGreaterThan(0)
      for (const [tag, attrs] of nodes) {
        expect(['rect', 'path']).toContain(tag)
        expect(Object.keys(attrs).length).toBeGreaterThan(0)
      }
    }
  })

  it('gives each name its own shape', () => {
    expect(iconGlyph('lock').map(([tag, attrs]) => [tag, attrs])).toEqual([
      [
        'rect',
        { width: '18', height: '11', x: '3', y: '11', rx: '2', ry: '2' },
      ],
      ['path', { d: 'M7 11V7a5 5 0 0 1 10 0v4' }],
    ])
    expect(iconGlyph('warning').map(([tag]) => tag)).toEqual([
      'path',
      'path',
      'path',
    ])
    expect(iconGlyph('warning')[1]).toEqual(['path', { d: 'M12 9v4' }])
    expect(iconGlyph('warning')[2]).toEqual(['path', { d: 'M12 17h.01' }])
    expect(iconGlyph('warning')[0]?.[1].d).toMatch(/^m21\.73 18-8-14/)
    expect(iconGlyph('unlink2')).toEqual([
      ['path', { d: 'M15 7h2a5 5 0 0 1 0 10h-2m-6 0H7A5 5 0 0 1 7 7h2' }],
    ])
  })
})

/** The icon glyphs the spread painter draws (Lucide-compatible paths, ISC). */

export type IconNode = readonly (readonly [string, Record<string, string>])[]

export type GlyphName = 'lock' | 'warning' | 'unlink2'

/** One glyph's SVG nodes (tag, attributes), drawn on a 24 × 24 box. */
export function iconGlyph(name: GlyphName): IconNode {
  switch (name) {
    case 'lock':
      return [
        [
          'rect',
          { width: '18', height: '11', x: '3', y: '11', rx: '2', ry: '2' },
        ],
        ['path', { d: 'M7 11V7a5 5 0 0 1 10 0v4' }],
      ]
    case 'warning':
      return [
        [
          'path',
          {
            d: 'm21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3',
          },
        ],
        ['path', { d: 'M12 9v4' }],
        ['path', { d: 'M12 17h.01' }],
      ]
    case 'unlink2':
      return [
        ['path', { d: 'M15 7h2a5 5 0 0 1 0 10h-2m-6 0H7A5 5 0 0 1 7 7h2' }],
      ]
  }
}

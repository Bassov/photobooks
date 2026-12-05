// The new kit's logo helper (uikit/next/src/core/brand.js): mountLogo takes the height from the
// data-polka attribute as a style property, so the attribute's text never becomes markup.
import { describe, expect, it } from 'vitest'
import { mountLogo } from '../uikit/next/src/core/brand.js'

function host(html) {
  const root = document.createElement('div')
  root.innerHTML = html
  return root
}

describe('mountLogo', () => {
  it('puts the logo at the attribute height', () => {
    const root = host('<span data-polka="17px">Polka</span>')
    mountLogo(root)
    const svg = root.querySelector('span > svg.polka-logo')
    expect(svg.style.height).toBe('17px')
    expect(svg.getAttribute('aria-label')).toBe('Polka')
  })

  it('falls back to 1em without a height', () => {
    const root = host('<span data-polka="">Polka</span>')
    mountLogo(root)
    expect(root.querySelector('svg.polka-logo').style.height).toBe('1em')
  })

  it('wraps the inline logo in its baseline span', () => {
    const root = host(
      '<p><b data-polka="0.7em" data-polka-inline>Polka</b></p>',
    )
    mountLogo(root)
    const svg = root.querySelector('b > span.polka-inline > svg.polka-logo')
    expect(svg.style.height).toBe('0.7em')
  })

  it('keeps markup in the attribute out of the DOM', () => {
    const root = host('<span data-polka="">Polka</span>')
    root
      .querySelector('span')
      .setAttribute('data-polka', '1em;"><img src=x onerror=alert(1)>')
    mountLogo(root)
    expect(root.querySelector('img')).toBeNull()
    expect(root.querySelectorAll('svg')).toHaveLength(1)
  })
})

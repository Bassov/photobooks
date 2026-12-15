import { afterEach, describe, expect, it, vi } from 'vitest'
import { sampleSiteInput } from '../site/sampleSite'
import type { SitePageInput } from '../site/siteInput'
import { sampleShelf } from './model/sampleShelf'

const mount = vi.hoisted(() =>
  vi.fn<(host: HTMLElement, input: SitePageInput) => { destroy: () => void }>(
    () => ({ destroy: () => undefined }),
  ),
)
vi.mock('./mountSite', () => ({ mountSite: mount }))

/** `shelf.html` at `search`, with `#site-root` (unless `root` is false) and `#site-data` when given. */
async function load(
  search: string,
  { data, root = true }: { data?: SitePageInput; root?: boolean } = {},
) {
  history.replaceState(null, '', `/shelf.html${search}`)
  document.body.innerHTML = root ? '<div id="site-root"></div>' : ''
  if (data) {
    const script = document.createElement('script')
    script.type = 'application/json'
    script.id = 'site-data'
    script.textContent = JSON.stringify(data)
    document.body.append(script)
  }
  vi.resetModules()
  await import('./main')
}

afterEach(() => {
  document.body.replaceChildren()
  mount.mockClear()
})

describe('shelf.html', () => {
  it("mounts the page's own data in #site-root", async () => {
    const data = sampleShelf(2, 'https://app.example')
    await load('?books=8', { data })
    await vi.waitFor(() => {
      expect(mount).toHaveBeenCalledTimes(1)
    })
    const [host, input] = mount.mock.calls[0] ?? []
    expect(host).toBe(document.getElementById('site-root'))
    expect(input).toEqual(data)
  })

  it('without data, ?books=<n> is the first n of the sample shelf at the page origin', async () => {
    await load('?books=3')
    await vi.waitFor(() => {
      expect(mount).toHaveBeenCalledTimes(1)
    })
    expect(mount.mock.calls[0]?.[1]).toEqual(
      sampleShelf(3, window.location.origin),
    )
  })

  it("without data or ?books, the product's sample site", async () => {
    await load('?empty=1')
    await vi.waitFor(() => {
      expect(mount).toHaveBeenCalledTimes(1)
    })
    expect(mount.mock.calls[0]?.[1]).toEqual(sampleSiteInput('?empty=1'))
  })

  it('mounts nothing on a page without #site-root', async () => {
    await load('', { root: false })
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(mount).not.toHaveBeenCalled()
  })
})

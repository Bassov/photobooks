import assert from 'node:assert/strict'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getThumbUrl, resetThumbCache } from '../../editor/thumbCache'
import type { SampleWidth } from '../kitSample'
import type { SampleSource } from './sampleSource'
import {
  SAMPLE_THUMB_CONCURRENCY,
  SAMPLE_THUMB_WIDTH,
  warmSampleThumbs,
} from './sampleThumbs'

type Read = Awaited<ReturnType<SampleSource['readPhoto']>>

const file = (id: string): Read => ({
  ok: true,
  value: new File([`pixels of ${id}`], `${id}.webp`, { type: 'image/webp' }),
})

/** A host whose reads wait until `answer` lets them go. */
function heldHost() {
  const held: { id: string; resolve: (read: Read) => void }[] = []
  // the width is read from the mock's calls
  const readPhoto = vi.fn<(id: string, width: SampleWidth) => Promise<Read>>(
    (id) =>
      new Promise<Read>((resolve) => {
        held.push({ id, resolve })
      }),
  )
  const answer = async (read: (id: string) => Read = file) => {
    const now = held.splice(0)
    for (const h of now) h.resolve(read(h.id))
    await vi.waitFor(() => undefined)
    return now.map((h) => h.id)
  }
  return { readPhoto, answer }
}

const IDS = ['01', '02', '03', '04', '05', '06']
const assetIdOf = (id: string) => `sample-${id}`

describe('warmSampleThumbs', () => {
  beforeEach(() => {
    resetThumbCache()
  })
  afterEach(() => {
    resetThumbCache()
  })

  it('reads each photo once at 640 in order, four at a time, and its thumb lands under the asset id', async () => {
    const host = heldHost()
    const made = vi.spyOn(URL, 'createObjectURL')

    const done = warmSampleThumbs(host, {
      ids: IDS,
      assetIdOf,
      isCurrent: () => true,
    })

    expect(SAMPLE_THUMB_WIDTH).toBe(640)
    expect(SAMPLE_THUMB_CONCURRENCY).toBe(4)
    expect(await host.answer()).toEqual(['01', '02', '03', '04'])
    expect(await host.answer()).toEqual(['05', '06'])
    await done
    expect(host.readPhoto.mock.calls).toEqual(IDS.map((id) => [id, 640]))
    // a thumb's URL is made when it is first read (thumb-urls-on-demand)
    expect(made).not.toHaveBeenCalled()
    const urls = IDS.map((id) => getThumbUrl(assetIdOf(id)))
    const blobs = made.mock.calls.map(([blob]) => blob as Blob)
    expect(await Promise.all(blobs.map((b) => b.text()))).toEqual(
      IDS.map((id) => `pixels of ${id}`),
    )
    expect(blobs.map((b) => b.type)).toEqual(IDS.map(() => 'image/webp'))
    expect(urls).toEqual(made.mock.results.map((r) => r.value as string))
  })

  it('a failed read leaves that photo waiting; the others land', async () => {
    const host = heldHost()

    const done = warmSampleThumbs(host, {
      ids: IDS.slice(0, 3),
      assetIdOf,
      isCurrent: () => true,
    })
    await host.answer((id) =>
      id === '02' ? { ok: false, code: 'sample-offline' } : file(id),
    )
    await done

    expect(getThumbUrl('sample-01')).toBeDefined()
    expect(getThumbUrl('sample-02')).toBeUndefined()
    expect(getThumbUrl('sample-03')).toBeDefined()
  })

  it('counts every read that ended, landed or failed', async () => {
    const host = heldHost()
    const onRead = vi.fn()

    const done = warmSampleThumbs(host, {
      ids: IDS.slice(0, 3),
      assetIdOf,
      isCurrent: () => true,
      onRead,
    })
    expect(onRead).not.toHaveBeenCalled()
    await host.answer((id) =>
      id === '02' ? { ok: false, code: 'sample-offline' } : file(id),
    )
    await done

    expect(onRead).toHaveBeenCalledTimes(3)
  })

  it('once the sample is not the open book, no more reads and nothing lands', async () => {
    const host = heldHost()
    let current = true

    const done = warmSampleThumbs(host, {
      ids: IDS,
      assetIdOf,
      isCurrent: () => current,
    })
    current = false
    await host.answer()
    await done

    expect(host.readPhoto).toHaveBeenCalledTimes(4)
    for (const id of IDS) expect(getThumbUrl(assetIdOf(id))).toBeUndefined()
  })

  it('a body read that ends after the sample was left stores no thumb', async () => {
    const host = heldHost()
    let current = true
    let release: (() => void) | undefined
    const late = (id: string): Read => {
      const photo = new File([`pixels of ${id}`], `${id}.webp`, {
        type: 'image/webp',
      })
      const body = photo.arrayBuffer.bind(photo)
      photo.arrayBuffer = () =>
        new Promise<ArrayBuffer>((resolve) => {
          release = () => {
            void body().then(resolve)
          }
        })
      return { ok: true, value: photo }
    }

    const done = warmSampleThumbs(host, {
      ids: ['01'],
      assetIdOf,
      isCurrent: () => current,
    })
    await host.answer(late)
    current = false
    assert(release !== undefined)
    release()
    await done

    expect(getThumbUrl('sample-01')).toBeUndefined()
  })

  it('reads nothing when the sample is already gone', async () => {
    const host = heldHost()

    await warmSampleThumbs(host, {
      ids: IDS,
      assetIdOf,
      isCurrent: () => false,
    })

    expect(host.readPhoto).not.toHaveBeenCalled()
  })
})

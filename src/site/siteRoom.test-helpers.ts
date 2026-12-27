import { sampleSiteInput } from './sampleSite'

/** A sample book page input (`alps` portrait, `sea` landscape, `lake` square). */
export function bookInput(id = 'alps') {
  const input = sampleSiteInput(`?book=${id}`)
  if (input.kind !== 'book') throw new Error('sample book missing')
  return input
}

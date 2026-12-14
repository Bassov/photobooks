import { openSampleBook } from './openSampleBook'

/** e2e seam for the sample trip (P08b's S2/S5 stub the host with `page.route`). */
export function exposeSampleTestApi(win: Window): void {
  win.__photobooksSample = { openSampleBook }
}

declare global {
  interface Window {
    __photobooksSample?: { openSampleBook: typeof openSampleBook }
  }
}

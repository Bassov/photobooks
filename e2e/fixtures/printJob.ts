import { expect, type Page } from '@playwright/test'

import {
  adoptIntoOpfsLibrary,
  expectPolkaSurface,
  openFinishSheet,
  pdfCard,
  polkaBookReady,
  polkaUrl,
} from './polkaHost'

// pdf-export e2e: the `?fixture=painter` editor (40 spreads, empty first
// frame) adopted into a fresh OPFS library, so Print writes
// `<library>/exports/`. The PDF worker's paint messages pass a page-side
// gate: `holdPdf` stops them, `releasePdf(n)` lets n through.

interface Gate {
  open: number
  queue: (() => void)[]
  release: (n: number) => void
}

/** Before the app loads: gate paint messages (`progress` / `done`) of PDF workers. */
export async function gatePdfWorker(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const gate: Gate = {
      open: Number.POSITIVE_INFINITY,
      queue: [],
      release(n) {
        gate.open += n
        while (gate.open > 0 && gate.queue.length > 0) {
          gate.open -= 1
          gate.queue.shift()?.()
        }
      },
    }
    ;(window as unknown as { __pdfGate: Gate }).__pdfGate = gate
    const Native = window.Worker
    class GatedWorker extends Native {
      private readonly pdf: boolean
      constructor(url: string | URL, options?: WorkerOptions) {
        super(url, options)
        this.pdf = String(url).includes('pdf.worker')
      }
      override set onmessage(handler: Worker['onmessage']) {
        if (!this.pdf || handler === null) {
          super.onmessage = handler
          return
        }
        super.onmessage = (event: MessageEvent) => {
          const data = event.data as object
          const deliver = () => {
            handler.call(this, event)
          }
          if (!('progress' in data) && !('done' in data)) {
            deliver()
          } else if (gate.open > 0) {
            gate.open -= 1
            deliver()
          } else {
            gate.queue.push(deliver)
          }
        }
      }
      override get onmessage(): Worker['onmessage'] {
        return super.onmessage
      }
    }
    window.Worker = GatedWorker
  })
}

/** Paint messages wait from now on. */
export const holdPdf = (page: Page) =>
  page.evaluate(() => {
    ;(window as unknown as { __pdfGate: Gate }).__pdfGate.open = 0
  })

/** Let `n` paint messages through (all with `Infinity`). */
export const releasePdf = (page: Page, n = Number.POSITIVE_INFINITY) =>
  page.evaluate((count) => {
    ;(window as unknown as { __pdfGate: Gate }).__pdfGate.release(count)
  }, n)

/** Polka form: the painter fixture in Polka's editor (`?ui=polka&fixture=painter`), adopted into a fresh OPFS
 *  library folder `folder`, the PDF worker gated. */
export async function openPolkaPrintFixture(
  page: Page,
  folder: string,
  query = '',
): Promise<void> {
  await gatePdfWorker(page)
  await page.goto(polkaUrl(`&fixture=painter${query}`))
  await expectPolkaSurface(page, 'editor')
  await polkaBookReady(page)
  await adoptIntoOpfsLibrary(page, folder)
  await polkaBookReady(page, { saved: true })
}

/** Polka form of Print: Finish → the PDF card's `Save PDF`, run to its end; the files' names as the card lists
 *  them (`[pages, cover]`), the sheet left open. */
export async function polkaPrint(page: Page): Promise<string[]> {
  await openFinishSheet(page)
  const card = pdfCard(page)
  await card.getByRole('button', { name: 'Save PDF' }).click()
  await expect(card.getByRole('status')).toHaveText('The PDF is ready', {
    timeout: 60_000,
  })
  return card
    .getByRole('list', { name: 'Files' })
    .locator('li code')
    .allTextContents()
}

/** Old-tree form (`/?fixture=painter`, the old editor's `spread-view`), kept until `polka-only`: the painter
 *  fixture adopted into a fresh OPFS library folder `folder`. Polka: `openPolkaPrintFixture`. */
export async function openPrintFixture(
  page: Page,
  folder: string,
  query = '',
): Promise<void> {
  await gatePdfWorker(page)
  await page.goto(`/?fixture=painter${query}`)
  await expect(page.getByTestId('spread-view').first()).toBeVisible()
  await adoptIntoOpfsLibrary(page, folder)
  await expect(page.getByTestId('book-size')).toContainText(/· (un)?saved$/)
}

/** Bytes and head of `<folder>/exports/<file>` (null when absent). */
export const readExport = (page: Page, folder: string, file: string) =>
  page.evaluate(
    async ({ folder, file }) => {
      try {
        const root = await navigator.storage.getDirectory()
        const library = await root.getDirectoryHandle(folder)
        const exports = await library.getDirectoryHandle('exports')
        const blob = await (await exports.getFileHandle(file)).getFile()
        const head = await blob.slice(0, 5).text()
        return { bytes: blob.size, head }
      } catch {
        return null
      }
    },
    { folder, file },
  )

/** Every byte of `<folder>/exports/<file>` (booklet-imposition: the PDF is loaded in the test). */
export async function readExportBytes(
  page: Page,
  folder: string,
  file: string,
): Promise<Uint8Array> {
  const bytes = await page.evaluate(
    async ({ folder, file }) => {
      const root = await navigator.storage.getDirectory()
      const library = await root.getDirectoryHandle(folder)
      const exports = await library.getDirectoryHandle('exports')
      const blob = await (await exports.getFileHandle(file)).getFile()
      return Array.from(new Uint8Array(await blob.arrayBuffer()))
    },
    { folder, file },
  )
  return new Uint8Array(bytes)
}

/** The next PDF write is refused like a revoked folder permission. */
export const denyNextWrite = (page: Page) =>
  page.evaluate(() => {
    const proto = FileSystemFileHandle.prototype
    const native = Reflect.get(proto, 'createWritable')
    // Library saves (book.json) keep writing.
    proto.createWritable = function deny(
      this: FileSystemFileHandle,
      ...args: Parameters<typeof native>
    ) {
      if (!this.name.endsWith('.pdf')) return native.apply(this, args)
      Reflect.set(proto, 'createWritable', native)
      return Promise.reject(new DOMException('denied', 'NotAllowedError'))
    }
  })

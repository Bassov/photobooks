import { expect, it, vi } from 'vitest'

const mountPhotobooks = vi.fn()
vi.mock('./ui/mountPhotobooks', () => ({ mountPhotobooks }))

const { configureProjectSession } = await import('./editor/projectSession')
const { createBrowserProjectSessionDeps } =
  await import('./editor/session/browserProjectSessionPlatform')
const { mountOldTreeNow } = await import('./oldTreeMount')

it('mounts the present interface with the browser session', () => {
  mountOldTreeNow()

  expect(mountPhotobooks).toHaveBeenCalledExactlyOnceWith({
    configureSession: configureProjectSession,
    createSessionDeps: createBrowserProjectSessionDeps,
  })
})

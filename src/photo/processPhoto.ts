import { exifParseSchema } from './exifSchema'
import { HEIC_UNSUPPORTED_MESSAGE, isHeicSignature } from './heic'
import { readJpegSofSize, stripJpegExif } from './jpegSof'
import { normalizeOrientation } from './normalizeOrientation'
import { PREVIEW_MAX_EDGE, THUMB_MAX_EDGE } from './photoEdges'
import { readExifImageSize } from './readExifImageSize'
import { readExifOrientation } from './readExifOrientation'
import { decodeJpegScaled } from './scaledDecode'
import type { ExifOrientation } from './types'

/** WebP encode quality for disposable thumb + working preview tiers. */
const PREVIEW_WEBP_QUALITY = 0.8

export interface PhotoWorkerRequest {
  id: string
  file: File
  /** Long-edge cap for the preview (default PREVIEW_MAX_EDGE). */
  maxEdge?: number
  /** When true, the preview long edge equals maxEdge even if the source is smaller. */
  cover?: boolean
  /**
   * Decode once and produce both thumb320 and working-preview-1280 WebP.
   * `previewBuffer` is the thumb; `workingBuffer` is the 1280 tier.
   */
  dualTiers?: boolean
  /**
   * When true, the success response carries the original body as
   * `sourceBuffer` (memory-root library seed). Otherwise it stays in the worker.
   */
  returnSource?: boolean
}

export interface PhotoWorkerSuccess {
  id: string
  ok: true
  name: string
  mimeType: string
  byteLength: number
  width: number
  height: number
  correctedWidth: number
  correctedHeight: number
  orientation: ExifOrientation
  previewBuffer: ArrayBuffer
  previewMimeType: string
  /** Present when `dualTiers` — working pasteboard preview (1280 WebP). */
  workingBuffer?: ArrayBuffer
  workingMimeType?: string
  /**
   * Original file body read for this job — present only for `returnSource`
   * requests and transferred (not cloned) so library seed can skip a second
   * full-file `arrayBuffer`.
   */
  sourceBuffer?: ArrayBuffer
}

/** Buffers the worker hands over with the success reply (no structured clone). */
export function photoWorkerTransferList(
  response: PhotoWorkerSuccess,
): Transferable[] {
  return response.sourceBuffer === undefined
    ? [response.previewBuffer]
    : [response.previewBuffer, response.sourceBuffer]
}

export interface PhotoWorkerFailure {
  id: string
  ok: false
  error: string
  /**
   * The file body could not be read (drive gone, share hiccup, file changed
   * since it was listed): an I/O failure to retry, not bad data.
   */
  readFailed?: true
}

export type PhotoWorkerResponse = PhotoWorkerSuccess | PhotoWorkerFailure

/**
 * Optional createImageBitmap resize so decode never materializes a full-res
 * bitmap when the long edge will be capped. Dimensions are source (pre-orient)
 * pixels; long-edge math matches corrected size because orientation only swaps.
 */
export function bitmapResizeOptions(
  width: number,
  height: number,
  maxEdge: number,
  cover: boolean,
  resizeQuality: 'pixelated' | 'low' | 'medium' | 'high' = 'medium',
):
  | Pick<ImageBitmapOptions, 'resizeWidth' | 'resizeHeight' | 'resizeQuality'>
  | undefined {
  if (!(width > 0 && height > 0 && maxEdge > 0)) {
    return undefined
  }
  const longEdge = Math.max(width, height)
  const scale = cover ? maxEdge / longEdge : Math.min(1, maxEdge / longEdge)
  if (!cover && scale >= 1) {
    return undefined
  }
  return {
    resizeWidth: Math.max(1, Math.round(width * scale)),
    resizeHeight: Math.max(1, Math.round(height * scale)),
    resizeQuality,
  }
}

function applyOrientationTransform(
  ctx: OffscreenCanvasRenderingContext2D,
  orientation: ExifOrientation,
  width: number,
  height: number,
): void {
  const { rotation, flipX, flipY, correctedW, correctedH } =
    normalizeOrientation(orientation, width, height)

  ctx.translate(correctedW / 2, correctedH / 2)
  ctx.rotate((rotation * Math.PI) / 180)
  ctx.scale(flipX ? -1 : 1, flipY ? -1 : 1)
  ctx.translate(-width / 2, -height / 2)
}

/** Decoded pixels to draw; `orientation` is what is still to apply by hand. */
interface PreviewSource {
  image: ImageBitmap | VideoFrame
  width: number
  height: number
  orientation: ExifOrientation
}

async function buildPreview(
  source: PreviewSource,
  maxEdge: number,
  cover: boolean,
): Promise<{ buffer: ArrayBuffer; mimeType: string }> {
  const { image, orientation } = source
  const rawW = source.width
  const rawH = source.height
  const { correctedW, correctedH } = normalizeOrientation(
    orientation,
    rawW,
    rawH,
  )

  const longEdge = Math.max(1, correctedW, correctedH)
  const scale = cover ? maxEdge / longEdge : Math.min(1, maxEdge / longEdge)
  const outW = Math.max(1, Math.round(correctedW * scale))
  const outH = Math.max(1, Math.round(correctedH * scale))

  const canvas = new OffscreenCanvas(outW, outH)
  const ctx = canvas.getContext('2d')
  if (!ctx) {
    throw new Error('OffscreenCanvas 2d context unavailable')
  }

  ctx.scale(scale, scale)
  applyOrientationTransform(ctx, orientation, rawW, rawH)
  ctx.drawImage(image, 0, 0)

  const blob = await canvas.convertToBlob({
    type: 'image/webp',
    quality: PREVIEW_WEBP_QUALITY,
  })
  return {
    buffer: await blob.arrayBuffer(),
    mimeType: blob.type || 'image/webp',
  }
}

type EncodedTiers = Pick<
  PhotoWorkerSuccess,
  'previewBuffer' | 'previewMimeType' | 'workingBuffer' | 'workingMimeType'
>

/** One decoded source → thumb (or `maxEdge` preview), plus 1280 when dual. */
async function encodeTiers(
  source: PreviewSource,
  dualTiers: boolean,
  maxEdge: number,
  cover: boolean,
): Promise<EncodedTiers> {
  if (!dualTiers) {
    const preview = await buildPreview(source, maxEdge, cover)
    return { previewBuffer: preview.buffer, previewMimeType: preview.mimeType }
  }
  const working = await buildPreview(source, PREVIEW_MAX_EDGE, cover)
  const thumb = await buildPreview(source, THUMB_MAX_EDGE, cover)
  return {
    previewBuffer: thumb.buffer,
    previewMimeType: thumb.mimeType,
    workingBuffer: working.buffer,
    workingMimeType: working.mimeType,
  }
}

/**
 * JPEG via ImageDecoder at reduced scale (no full-file read unless
 * `returnSource`); undefined when that path does not apply.
 */
async function processScaledJpeg(
  request: PhotoWorkerRequest,
  dualTiers: boolean,
  maxEdge: number,
  cover: boolean,
): Promise<PhotoWorkerSuccess | undefined> {
  const scaled = await decodeJpegScaled(request.file, maxEdge)
  if (scaled === undefined) {
    return undefined
  }
  const { frame, width, height, orientation } = scaled
  try {
    const tiers = await encodeTiers(
      {
        image: frame,
        width: frame.displayWidth,
        height: frame.displayHeight,
        orientation: scaled.residualOrientation,
      },
      dualTiers,
      maxEdge,
      cover,
    )
    const transform = normalizeOrientation(orientation, width, height)
    const success: PhotoWorkerSuccess = {
      id: request.id,
      ok: true,
      name: request.file.name,
      mimeType: request.file.type,
      byteLength: request.file.size,
      width,
      height,
      correctedWidth: transform.correctedW,
      correctedHeight: transform.correctedH,
      orientation,
      ...tiers,
    }
    if (request.returnSource === true) {
      success.sourceBuffer = await request.file.arrayBuffer()
    }
    return success
  } finally {
    frame.close()
  }
}

export async function processPhotoRequest(
  request: PhotoWorkerRequest,
): Promise<PhotoWorkerResponse> {
  const dualTiers = request.dualTiers === true
  const maxEdge = dualTiers
    ? PREVIEW_MAX_EDGE
    : (request.maxEdge ?? PREVIEW_MAX_EDGE)
  const cover = request.cover === true
  try {
    const scaled = await processScaledJpeg(request, dualTiers, maxEdge, cover)
    if (scaled !== undefined) {
      return scaled
    }
  } catch {
    // ImageDecoder failed: the createImageBitmap path decodes or reports it.
  }
  return processWithBitmap(request, dualTiers, maxEdge, cover)
}

async function processWithBitmap(
  request: PhotoWorkerRequest,
  dualTiers: boolean,
  maxEdge: number,
  cover: boolean,
): Promise<PhotoWorkerResponse> {
  let buffer: ArrayBuffer | undefined
  try {
    buffer = await request.file.arrayBuffer()
    const mimeType = request.file.type || 'application/octet-stream'
    const name = request.file.name
    const byteLength = request.file.size

    const orientation = await readExifOrientation(buffer)

    const sizeRaw = await readExifImageSize(buffer)
    const parsed = exifParseSchema
      .pick({
        ImageWidth: true,
        ImageHeight: true,
        ExifImageWidth: true,
        ExifImageHeight: true,
      })
      .parse(sizeRaw ?? {})

    const decodeBuffer =
      mimeType === 'image/jpeg' || mimeType === 'image/jpg'
        ? stripJpegExif(buffer)
        : buffer
    const sof = readJpegSofSize(buffer)

    const blob = new Blob([new Uint8Array(decodeBuffer)], {
      type: mimeType,
    })
    const knownWidth = sof?.width ?? parsed.ImageWidth ?? parsed.ExifImageWidth
    const knownHeight =
      sof?.height ?? parsed.ImageHeight ?? parsed.ExifImageHeight
    const resize =
      typeof knownWidth === 'number' && typeof knownHeight === 'number'
        ? bitmapResizeOptions(
            knownWidth,
            knownHeight,
            maxEdge,
            cover,
            maxEdge <= THUMB_MAX_EDGE ? 'low' : 'medium',
          )
        : undefined
    const bitmap = await createImageBitmap(blob, {
      imageOrientation: 'none',
      ...resize,
    })

    try {
      const width = knownWidth ?? bitmap.width
      const height = knownHeight ?? bitmap.height

      const transform = normalizeOrientation(orientation, width, height)
      const tiers = await encodeTiers(
        {
          image: bitmap,
          width: bitmap.width,
          height: bitmap.height,
          orientation,
        },
        dualTiers,
        maxEdge,
        cover,
      )
      const success: PhotoWorkerSuccess = {
        id: request.id,
        ok: true,
        name,
        mimeType,
        byteLength,
        width,
        height,
        correctedWidth: transform.correctedW,
        correctedHeight: transform.correctedH,
        orientation,
        ...tiers,
      }
      // FSA roots re-resolve from the folder handle: keep the body in the worker.
      if (request.returnSource === true) {
        success.sourceBuffer = buffer
      }
      return success
    } finally {
      bitmap.close()
    }
  } catch (error) {
    if (buffer !== undefined && isHeicSignature(buffer)) {
      return { id: request.id, ok: false, error: HEIC_UNSUPPORTED_MESSAGE }
    }
    const message =
      error instanceof Error ? error.message : 'Failed to load photo'
    if (buffer === undefined) {
      // `file.arrayBuffer()` threw (NotReadableError / NotFoundError).
      return { id: request.id, ok: false, error: message, readFailed: true }
    }
    return { id: request.id, ok: false, error: message }
  }
}

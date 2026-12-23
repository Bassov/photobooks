import { useState, useSyncExternalStore, type ReactNode } from 'react'
import {
  frameStyleName,
  frameStylePresets,
  type Book,
  type Frame,
  type FrameStyle,
} from '../../../../core'
import {
  dispatchBookOp,
  getBookStoreSnapshot,
  subscribeBookStore,
} from '../../../../editor/bookStore'
import {
  proposedName,
  STYLE_RANGES,
  type FrameSectionProps,
  type OwnStyle,
  type StyleLook,
} from '../../../kitDesign'
import { useSame } from '../../state/useSame'
import { styleOf } from './frameValues'
import { SaveStyleHost } from './SaveStyleHost'

/** What `FrameSection` takes for its Style list and its Mat, Line, Corners rows. */
export type StyleProps = Pick<
  FrameSectionProps,
  'style' | 'look' | 'own' | 'onStyle' | 'onLook' | 'onSaveAs'
>

export interface StylesHostProps {
  spreadId: string
  frame: Frame
  /** The frame's style as the kit's list keys it (`none`, a preset id, a book style id), and its numbers. */
  style: string
  look: StyleLook
  children: (styles: StyleProps) => ReactNode
}

/** The book's own styles (not a preset), under their names (`Style <n>` without one). */
function ownStylesOf(book: Book, frame: Frame): OwnStyle[] {
  const presets = new Set(frameStylePresets().map((p) => p.id))
  return Object.entries(book.frameStyles)
    .filter(([id]) => !presets.has(id))
    .map(([id, s]) => ({
      id,
      name: frameStyleName(id, s),
      look: styleOf(book, { ...frame, frameStyleId: id }).look,
    }))
}

/** Two lists of the same styles under the same names and looks. */
function sameStyles(a: readonly OwnStyle[], b: readonly OwnStyle[]): boolean {
  return JSON.stringify(a) === JSON.stringify(b)
}

/** The book's field of a kit number. */
function fieldOf(key: keyof StyleLook): keyof FrameStyle {
  const field: Record<keyof StyleLook, keyof FrameStyle> = {
    mat: 'matMm',
    line: 'strokeMm',
    corners: 'cornerRadiusMm',
  }
  return field[key]
}

/**
 * The frame's style in the Frame section (Spec rd-prod-w3 §9 P25c): the kit's list (`None`, the built-in three, the
 * book's own, `Save as a style…`) → `applyFrameStyle`; Mat, Line, Corners → `editFrameStyle` on the frame's style,
 * clamped to the kit's ranges, so every frame of that style follows; `Save as a style…` opens `SaveStyleHost`.
 */
export function StylesHost(props: StylesHostProps) {
  const { spreadId, frame } = props
  const book = useSyncExternalStore(
    subscribeBookStore,
    () => getBookStoreSnapshot().book,
  )
  const [saving, setSaving] = useState<string | null>(null)
  // a book edit that leaves the book's styles as they were (a key typed) keeps the list, so the section stays
  const own = useSame(ownStylesOf(book, frame), sameStyles)
  const styleId = frame.frameStyleId
  return (
    <>
      {props.children({
        style: props.style,
        look: props.look,
        own,
        onStyle: (key) => {
          dispatchBookOp({
            type: 'applyFrameStyle',
            spreadId,
            frameId: frame.id,
            styleId: key === 'none' ? undefined : key,
          })
        },
        onLook: (key, value) => {
          if (styleId === undefined) return
          const r = STYLE_RANGES[key]
          dispatchBookOp(
            {
              type: 'editFrameStyle',
              styleId,
              patch: {
                [fieldOf(key)]: Math.min(r.max, Math.max(r.min, value)),
              },
            },
            // each commit its own step: `editFrameStyle`'s coalesce key would fold two commits of one field
            `polka-style-look:${crypto.randomUUID()}`,
          )
        },
        onSaveAs: () => {
          setSaving(proposedName(props.style, own))
        },
      })}
      <SaveStyleHost
        spreadId={spreadId}
        frameId={frame.id}
        own={own}
        name={saving}
        onClose={() => {
          setSaving(null)
        }}
      />
    </>
  )
}

import { useEffect } from 'react'
import {
  setHidden,
  TextMarks,
  TextOver,
  Turned,
  useHidden,
} from '../../../kitDesign'
import { overMark, type TextOnSpread } from './textModel'
import { textBoxOf } from './usePicks'
import './TypingLayer.css'

/* What typing draws over the engine's words (Spec rd-prod-w3 R6, §10 P27b), in the kit `Layers`' `typing` slot: for
   each text frame of the spread the kit's `TextMarks` measuring the engine's text box (the caret one line high and
   the picked ground in the frame typed in; the lines left out by the kit's hidden-line rule) and the kit's `+`
   (`TextOver`) on a frame whose lines are left out. A frame keeps its size; a caret on a hidden line is not seen. */

export interface TypingLayerProps {
  /** Where the engine's paper is (the Design table). */
  root: () => ParentNode | null
  frames: readonly TextOnSpread[]
  /** The caret and the pick in the frame typed in, or null. */
  typing: { frameId: string; at: number; from: number } | null
  /** The one picked frame whose handles show, or null: its `+` stands clear of the corner handle of the line set. */
  handled: string | null
}

export function TypingLayer({
  root,
  frames,
  typing,
  handled,
}: TypingLayerProps) {
  return frames.map((f) => (
    <FrameMarks
      key={f.id}
      root={root}
      frame={f}
      at={typing?.frameId === f.id ? typing : null}
      handled={handled === f.id}
    />
  ))
}

/** The paper's box on the screen (none before it is drawn). */
const paperOf = (root: ParentNode | null) =>
  root?.querySelector('.pk-design-paper')?.getBoundingClientRect() ?? {
    width: 0,
    height: 0,
  }

function FrameMarks({
  root,
  frame,
  at,
  handled,
}: {
  root: () => ParentNode | null
  frame: TextOnSpread
  at: { at: number; from: number } | null
  handled: boolean
}) {
  const hidden = useHidden(frame.id)
  const { id, box } = frame
  useEffect(
    () => () => {
      setHidden(id, 0)
    },
    [id],
  )
  return (
    <>
      <TextMarks
        measure={() => {
          const r = root()
          const box = r === null ? null : textBoxOf(r, id)
          // a turned frame is measured with its turn taken off: the kit's `upright` sets `[data-turned]` straight
          box?.parentElement?.toggleAttribute('data-turned', frame.angle !== 0)
          return box
        }}
        at={at === null ? null : at.at}
        {...(at === null ? {} : { from: at.from })}
        text={frame.text}
        values={frame.values}
        textStyle={frame.textStyle}
        watch={`${String(box.w)} ${String(box.h)} ${String(frame.angle)}`}
        onHidden={(lines) => {
          setHidden(id, lines)
        }}
      />
      {hidden > 0 ? (
        <Turned frame={box} id={id} angle={frame.angle}>
          {(b) => (
            <TextOver
              frame={b}
              mark={handled ? overMark(box, paperOf(root())) : 'rest'}
            />
          )}
        </Turned>
      ) : null}
    </>
  )
}

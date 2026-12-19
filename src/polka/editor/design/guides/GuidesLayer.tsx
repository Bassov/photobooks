import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react'
import { createPortal } from 'react-dom'
import {
  getBookStoreSnapshot,
  subscribeBookStore,
} from '../../../../editor/bookStore'
import { useTableCamera } from '../../../kitFrame'
import { GuideLine, Rulers } from '../../../kitDesign'
import { spreadBox } from '../../frame/place'
import { useBarTool, useViews } from '../designView'
import { guideList, spreadFrame } from './guideList'
import './guides.css'
import { setOverRuler } from './rulerHint'
import { useGuides } from './useGuides'

const readBook = () => getBookStoreSnapshot().book

/** The rulers' hover (the kit's `DesignDemo` wrapper, M339): the pointer resting on a ruler with no button down
 *  says how to make a guide; leaving, a press, or rulers that make none (another tool, the hand) say nothing. */
function RulerHover({
  makes,
  children,
}: {
  makes: boolean
  children: ReactNode
}) {
  // rulers that stop making guides (another tool, the hand) or go: the sentence goes with them
  useEffect(
    () => () => {
      setOverRuler(false)
    },
    [makes],
  )
  return (
    <div
      className="po-rulers"
      onPointerMove={(e) => {
        setOverRuler(
          makes &&
            e.buttons === 0 &&
            e.target instanceof Element &&
            e.target.closest('[data-ruler]') !== null,
        )
      }}
      onPointerLeave={() => {
        setOverRuler(false)
      }}
      onPointerDown={() => {
        setOverRuler(false)
      }}
    >
      {children}
    </div>
  )
}

/** Where the layer draws: the kit's `Layers` over-layer beside it (the pair's box under the camera) and the kit's
 *  table (`.pk-table`) it stands in. */
interface Hosts {
  over: HTMLElement
  table: Element | null
}

function findHosts(anchor: HTMLElement | null): Hosts | null {
  const over = anchor?.parentElement?.querySelector<HTMLElement>(
    '.pk-design-stage > .pk-design-over',
  )
  if (anchor == null || over == null) return null
  return { over, table: anchor.closest('.pk-table') }
}

/**
 * The guides and the rulers of the spread in Design (Spec rd-prod-w3 §8 P24b): the kit's `GuideLine` for each guide
 * the spread shows while the bar's Guides is on (a master's and a locked one take no move), drawn in the kit's
 * `Layers` over-layer, so a line is one screen pixel at any zoom; with Rulers on, the kit's `Rulers` over the kit's
 * table, so they stand still while the view moves, millimetres from the page's top left (a pair's left page; the
 * single first page's own edge in the pair's right half, M333). Both are portals: a press
 * on a strip or a ruler comes back to this anchor and is `useGuides`'s.
 */
export function GuidesLayer({ spreadId }: { spreadId: string }) {
  const book = useSyncExternalStore(subscribeBookStore, readBook, readBook)
  const views = useViews()
  const tool = useBarTool()
  const cam = useTableCamera()
  const anchor = useRef<HTMLDivElement>(null)
  const [hosts, setHosts] = useState<Hosts | null>(null)
  useLayoutEffect(() => {
    setHosts(findHosts(anchor.current))
  }, [spreadId])
  const press = useGuides(
    spreadId,
    () => hosts?.over ?? null,
    cam?.hand != null,
  )
  const trim = book.settings.trim
  const guides = views.has('guides') ? guideList(book, spreadId) : []
  // the single first page stands in the pair's right half: its rulers count from its own left edge (M333)
  const page = spreadFrame(book, spreadId)?.page
  const firstAlone = page?.pages === 1 && page.side === 'right'
  return (
    <div
      ref={anchor}
      className="po-guides"
      data-spread={spreadId}
      onPointerDown={press}
    >
      {hosts !== null && guides.length > 0
        ? createPortal(
            <div className="po-guides-lines">
              {guides.map((g) => (
                <GuideLine
                  key={g.id}
                  id={g.id}
                  axis={g.axis}
                  at={g.at}
                  {...(g.locked === true ? { locked: true } : {})}
                />
              ))}
            </div>,
            hosts.over,
          )
        : null}
      {views.has('rulers') && hosts?.table != null
        ? createPortal(
            <RulerHover makes={tool === 'select' && cam?.hand == null}>
              <Rulers
                spreadW={spreadBox(trim).width}
                spreadMm={{ w: trim.widthMm * 2, h: trim.heightMm }}
                originMm={firstAlone ? trim.widthMm : 0}
              />
            </RulerHover>,
            hosts.table,
          )
        : null}
    </div>
  )
}

/* The toast queue (rd-foundation-1 section 3, ToastRegion). Plain TS, no React: the region subscribes.
   - At most `max` (3) stand; the rest wait, first come first shown.
   - A toast without an action leaves `timeout` (4 s) after it appeared, not after it was queued. The clocks stop
     while the region is paused (pointer or focus in the column) and go on with what was left.
   - A toast with an action stays until the action is used, its caller closes it, or it is replaced.
   - Every toast has a key: by default its mark and its words; the same key again adds no row (the words are
     updated, a standing one's clock starts again, a waiting one keeps its place in the line).
   - A toast with Undo has the fixed key `undo`: a new one takes the standing one's place, without motion. */

export type ToastMark = "tick" | "triangle"

export interface ToastAction {
  label: string
  /** Called when the action is used; the toast then leaves. */
  onAction?: () => void
}

export interface ToastContent {
  text: string
  /** The second line (two-line form). */
  more?: string
  mark?: ToastMark
  action?: ToastAction
  /** One cause whose words vary (a trouble toast always gives the cause's id). Default: mark + words. */
  key?: string
}

export interface QueuedToast extends ToastContent {
  /** Unique per row: a replaced Undo toast gets a new id in the same place. */
  id: number
  key: string
  /** The id of the standing toast this one took the place of (no motion). */
  replaces?: number
}

interface Clock {
  left: number
  startedAt: number
  timer?: ReturnType<typeof setTimeout> | undefined
}

export const UNDO_KEY = "undo"

/** The default key: the mark and the words (text, second line, action label); an Undo toast's is `undo`. */
export function toastKey(t: ToastContent): string {
  if (t.key !== undefined) return t.key
  if (t.action?.label === "Undo") return UNDO_KEY
  return [t.mark ?? "", t.text, t.more ?? "", t.action?.label ?? ""].join("␟")
}

export class ToastQueue {
  readonly max: number
  readonly timeout: number
  private standing: QueuedToast[] = []
  private waiting: QueuedToast[] = []
  private clocks = new Map<number, Clock>()
  private paused = false
  private nextId = 1
  private listeners = new Set<() => void>()
  private snapshot: readonly QueuedToast[] = []

  /** `timeout`: ms a toast without an action stands; `Infinity` = never leaves by itself (a specimen). */
  constructor({ max = 3, timeout = 4000 }: { max?: number; timeout?: number } = {}) {
    this.max = max
    this.timeout = timeout
  }

  /** The toasts standing, oldest first (the newest is drawn lowest). Stable between changes. */
  get visible(): readonly QueuedToast[] {
    return this.snapshot
  }

  /** How many wait for a place. */
  get waitingCount(): number {
    return this.waiting.length
  }

  subscribe = (fn: () => void): (() => void) => {
    this.listeners.add(fn)
    return () => this.listeners.delete(fn)
  }

  getSnapshot = (): readonly QueuedToast[] => this.snapshot

  /** Shows a toast (or updates the one with its key). Returns the key, to close it later. */
  add(content: ToastContent): string {
    const key = toastKey(content)
    const at = this.standing.findIndex((t) => t.key === key)
    if (at >= 0) {
      const old = this.standing[at]!
      if (key === UNDO_KEY) {
        const fresh: QueuedToast = { ...content, key, id: this.nextId++, replaces: old.id }
        this.stopClock(old.id)
        this.standing[at] = fresh
        this.startClock(fresh)
      } else {
        const updated: QueuedToast = { ...content, key, id: old.id }
        this.standing[at] = updated
        this.stopClock(old.id)
        this.startClock(updated)
      }
      this.emit()
      return key
    }
    const w = this.waiting.findIndex((t) => t.key === key)
    if (w >= 0) {
      this.waiting[w] = { ...content, key, id: this.waiting[w]!.id }
      return key
    }
    this.waiting.push({ ...content, key, id: this.nextId++ })
    this.pump()
    this.emit()
    return key
  }

  /** Takes a toast away (standing or waiting). */
  close(key: string): void {
    const w = this.waiting.findIndex((t) => t.key === key)
    if (w >= 0) this.waiting.splice(w, 1)
    const at = this.standing.findIndex((t) => t.key === key)
    if (at < 0) return
    this.stopClock(this.standing[at]!.id)
    this.standing.splice(at, 1)
    this.pump()
    this.emit()
  }

  /** The action was used: run it, then the toast leaves. */
  act(key: string): void {
    const t = this.standing.find((x) => x.key === key)
    t?.action?.onAction?.()
    this.close(key)
  }

  /** Stops every clock (pointer or focus entered the column). */
  pause(): void {
    if (this.paused) return
    this.paused = true
    const now = Date.now()
    for (const c of this.clocks.values()) {
      if (c.timer === undefined) continue
      clearTimeout(c.timer)
      c.timer = undefined
      c.left = Math.max(0, c.left - (now - c.startedAt))
    }
  }

  /** The clocks go on with what was left. */
  resume(): void {
    if (!this.paused) return
    this.paused = false
    for (const [id, c] of this.clocks) this.run(id, c)
  }

  private pump(): void {
    while (this.standing.length < this.max && this.waiting.length > 0) {
      const t = this.waiting.shift()!
      this.standing.push(t)
      this.startClock(t)
    }
  }

  private startClock(t: QueuedToast): void {
    if (t.action || !Number.isFinite(this.timeout)) return
    const c: Clock = { left: this.timeout, startedAt: Date.now() }
    this.clocks.set(t.id, c)
    if (!this.paused) this.run(t.id, c)
  }

  private run(id: number, c: Clock): void {
    c.startedAt = Date.now()
    c.timer = setTimeout(() => {
      const t = this.standing.find((x) => x.id === id)
      if (t) this.close(t.key)
    }, c.left)
  }

  private stopClock(id: number): void {
    const c = this.clocks.get(id)
    if (c?.timer !== undefined) clearTimeout(c.timer)
    this.clocks.delete(id)
  }

  private emit(): void {
    this.snapshot = [...this.standing]
    for (const fn of this.listeners) fn()
  }
}

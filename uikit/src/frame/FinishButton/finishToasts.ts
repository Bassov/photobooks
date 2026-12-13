import { type ToastContent, ToastQueue } from "../../ui/ToastRegion/ToastRegion"

interface Clock {
  left: number
  startedAt: number
  timer?: ReturnType<typeof setTimeout>
}

/** The frame's toast queue with one more rule (Designer spec rd-finish 4.5): a toast with an action that its caller
 *  takes away after a time (`addFor`). Its clock follows the region's rule: it stops while the pointer or focus is
 *  in the column and goes on with what was left. */
export class FinishToasts extends ToastQueue {
  private held = false
  private timed = new Map<string, Clock>()

  /** Shows the toast and takes it away `ms` after it appeared (or when its caller closes it). */
  addFor(content: ToastContent, ms: number): string {
    const key = this.add(content)
    this.stop(key)
    const c: Clock = { left: ms, startedAt: Date.now() }
    this.timed.set(key, c)
    if (!this.held) this.go(key, c)
    return key
  }

  override close(key: string): void {
    this.stop(key)
    super.close(key)
  }

  override pause(): void {
    super.pause()
    if (this.held) return
    this.held = true
    const now = Date.now()
    for (const c of this.timed.values()) {
      clearTimeout(c.timer)
      c.timer = undefined
      c.left = Math.max(0, c.left - (now - c.startedAt))
    }
  }

  override resume(): void {
    super.resume()
    if (!this.held) return
    this.held = false
    for (const [key, c] of this.timed) this.go(key, c)
  }

  private go(key: string, c: Clock): void {
    c.startedAt = Date.now()
    c.timer = setTimeout(() => {
      this.close(key)
    }, c.left)
  }

  private stop(key: string): void {
    clearTimeout(this.timed.get(key)?.timer)
    this.timed.delete(key)
  }
}

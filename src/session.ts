import type { Progress } from './progress'
import type { Round } from './round'

/** Which level is being played, and what happens when a round starts and ends. */
export class Session {
  current: number
  hasThrown = false
  private isFinished = false
  private readonly progress: Progress
  private readonly count: number

  constructor(progress: Progress, count: number) {
    this.progress = progress
    this.count = count
    this.current = progress.next
  }

  get isLast(): boolean { return this.current === this.count - 1 }

  /** The level that Next goes to. */
  get after(): number { return Math.min(this.current + 1, this.count - 1) }

  begin(level: number) {
    this.current = level
    this.hasThrown = false
    this.isFinished = false
  }

  /** A round is one try however many throws it takes. Tries show where friends get stuck. */
  countThrow() {
    if (!this.hasThrown) this.progress.countTry(this.current)
    this.hasThrown = true
  }

  /** Records a result the first time it is seen. True means it was new. */
  finish({ status, stars }: Pick<Round, 'status' | 'stars'>): boolean {
    if (this.isFinished || (status !== 'won' && status !== 'lost')) return false
    this.isFinished = true
    if (status === 'won') this.progress.clear(this.current, stars)
    return true
  }
}

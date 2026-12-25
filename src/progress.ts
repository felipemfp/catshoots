const KEY = 'knock-it-off:progress'

type Store = Pick<Storage, 'getItem' | 'setItem'>

/** Best stars and tries for each level, kept in the browser. */
export class Progress {
  private readonly best: number[]
  private readonly tried: number[]
  private readonly count: number
  private readonly store: Store

  constructor(count: number, store: Store) {
    this.count = count
    this.store = store
    const saved = this.read()
    this.best = this.clean(saved.stars, 3)
    this.tried = this.clean(saved.tries, Infinity)
  }

  /** 0 means not cleared yet. */
  stars(level: number): number { return this.best[level]! }
  tries(level: number): number { return this.tried[level]! }
  get totalStars(): number { return this.best.reduce((a, b) => a + b, 0) }
  get finished(): boolean { return this.best.every((s) => s > 0) }

  /** The first level not cleared yet, or the last one. */
  get next(): number {
    const first = this.best.indexOf(0)
    return first < 0 ? this.count - 1 : first
  }

  isOpen(level: number): boolean { return level <= this.next }

  clear(level: number, stars: number) {
    this.best[level] = Math.max(this.best[level]!, stars)
    this.save()
  }

  countTry(level: number) {
    this.tried[level]!++
    this.save()
  }

  private clean(values: unknown, max: number): number[] {
    return Array.from({ length: this.count }, (_, i) => {
      const n: unknown = Array.isArray(values) ? values[i] : 0
      return Number.isSafeInteger(n) && (n as number) >= 0 && (n as number) <= max ? (n as number) : 0
    })
  }

  private read(): { stars?: unknown; tries?: unknown } {
    try {
      return JSON.parse(this.store.getItem(KEY) ?? '{}') ?? {}
    } catch {
      return {} // blocked or damaged: start fresh
    }
  }

  private save() {
    try {
      this.store.setItem(KEY, JSON.stringify({ stars: this.best, tries: this.tried }))
    } catch { /* blocked: progress lasts for this visit */ }
  }
}

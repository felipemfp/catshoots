import { launch, step, STEP, type Flight, type FlightEvent, type Level, type Point, type Velocity } from './physics'

export type Status = 'ready' | 'flying' | 'won' | 'lost'

/** One try at a level: hairballs left, what is broken, and whether it is over. */
export class Round {
  readonly level: Level
  readonly broken = new Set<number>()
  hairballs: number
  flight: Flight | null = null
  lastPath: Point[] = []
  private unspentMs = 0

  constructor(level: Level) {
    this.level = level
    this.hairballs = level.hairballs
  }

  get status(): Status {
    if (this.flight) return 'flying'
    if (this.broken.size >= this.level.goal) return 'won'
    return this.hairballs > 0 ? 'ready' : 'lost'
  }

  shoot(v: Velocity): boolean {
    if (this.status !== 'ready') return false
    this.hairballs--
    this.unspentMs = 0
    this.flight = launch(this.level, v)
    this.lastPath = [{ x: this.flight.x, y: this.flight.y }]
    return true
  }

  /** Runs as many fixed steps as fit in `ms`, carrying the remainder over. */
  advance(ms: number): FlightEvent[] {
    const events: FlightEvent[] = []
    if (!this.flight) return events
    this.unspentMs += ms
    while (this.flight && this.unspentMs >= STEP * 1000) {
      this.unspentMs -= STEP * 1000
      events.push(...step(this.flight, this.level, this.broken))
      this.lastPath.push({ x: this.flight.x, y: this.flight.y })
      if (this.flight.done) this.flight = null
    }
    return events
  }
}

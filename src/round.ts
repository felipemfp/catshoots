import { launch, step, STEP, type Flight, type FlightEvent, type Kind, type Level, type Point, type Velocity } from './physics'

export type Status = 'ready' | 'flying' | 'won' | 'lost'

/** One try at a level: yarn balls left, what is broken, and whether it is over. */
export class Round {
  readonly level: Level
  readonly broken = new Set<number>()
  yarnBalls: number
  flight: Flight | null = null
  lastPath: Point[] = []
  thrown = 0
  /** Yarn balls taken by alarm clocks. */
  lost = 0
  /** Broken objects that count toward the goal. */
  score = 0
  private unspentMs = 0

  constructor(level: Level) {
    this.level = level
    this.yarnBalls = level.yarnBalls
  }

  get status(): Status {
    if (this.flight) return 'flying'
    if (this.score >= this.level.goal) return 'won'
    return this.yarnBalls > 0 ? 'ready' : 'lost'
  }

  get used(): number {
    return this.thrown + this.lost
  }

  /** 1 to 3 once the level is won, by yarn balls used. */
  get stars(): number {
    if (this.status !== 'won') return 0
    const [three, two] = this.level.stars
    return this.used <= three ? 3 : this.used <= two ? 2 : 1
  }

  shoot(v: Velocity): boolean {
    if (this.status !== 'ready') return false
    this.yarnBalls--
    this.thrown++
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
      for (const event of step(this.flight, this.level, this.broken)) {
        if (event.type === 'break') this.count(this.level.breakables[event.index]!.kind)
        events.push(event)
      }
      this.lastPath.push({ x: this.flight.x, y: this.flight.y })
      if (this.flight.done) this.flight = null
    }
    return events
  }
  private count(kind: Kind) {
    if (kind === 'clock') {
      if (this.yarnBalls === 0) return // nothing left to take
      this.yarnBalls--
      this.lost++
    } else if (kind !== 'dome') {
      this.score++
      if (kind === 'jar') this.yarnBalls++
    }
  }
}

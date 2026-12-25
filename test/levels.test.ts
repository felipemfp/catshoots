import { describe, expect, it } from 'vitest'
import { LEVELS, START } from '../src/levels'
import { aimFromDrag, BALL_RADIUS, CUSHION_RADIUS, KINDS, WORLD, type Cushion, type Point } from '../src/physics'
import { Round } from '../src/round'
import { fire } from './player'

// Ways this can fail:
//  - a level can't be won, or three stars can't be earned
//  - one lucky shot clears a level
//  - the chain reaction level has no cans close enough to set each other off
//  - objects overlap, hang off their shelf or sit where they can't be seen
//  - a cushion touches an object, so it breaks on a bounce that looks clean

const gap = (a: Point, b: Point) => Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2)
function toCushion(p: Point, c: Cushion) {
  const ex = c.x2 - c.x1, ey = c.y2 - c.y1
  const t = Math.max(0, Math.min(1, ((p.x - c.x1) * ex + (p.y - c.y1) * ey) / (ex * ex + ey * ey)))
  return gap(p, { x: c.x1 + ex * t, y: c.y1 + ey * t })
}

/** Pixels between throws. `npm run sweep` tries every one, which takes minutes. */
const SWEEP = Number(import.meta.env.VITE_SWEEP ?? 10)

it('has ten levels', () => expect(LEVELS).toHaveLength(10))

it('Soft Landing survives the throw that once cleared it alone', () => {
  const r = new Round(LEVELS.find((l) => l.name === 'Soft Landing')!)
  fire(r, [-84, 118])
  expect(r.status).not.toBe('won')
})

it('Chain Reaction lets one can set off a second, and that one a third', () => {
  const level = LEVELS.find((l) => l.name === 'Chain Reaction')!
  let longest = 0
  for (let dx = -160; dx <= -40; dx += 8) for (let dy = 0; dy <= 120; dy += 8) {
    const r = new Round(level)
    r.shoot(aimFromDrag(dx, dy)!)
    while (r.flight) for (const e of r.advance(1000)) {
      if (e.type === 'break' && level.breakables[e.index]!.kind === 'can') longest = Math.max(longest, e.wave + 1)
    }
  }
  expect(longest).toBeGreaterThanOrEqual(3)
})

describe.each(LEVELS)('$name', (level) => {
  it('earns three stars with its solution', () => {
    const r = new Round(level)
    for (const drag of level.solution) fire(r, drag)
    expect(r.status).toBe('won')
    expect(r.stars).toBe(3)
  })
  it('never falls to a single throw', () => {
    for (let dx = -160; dx <= 160; dx += SWEEP) for (let dy = -160; dy <= 160; dy += SWEEP) {
      const r = new Round(level)
      fire(r, [dx, dy])
      if (r.status === 'won') expect.fail(`the drag ${dx},${dy} clears it`)
    }
  }, 300_000)
  it('can earn one, two or three stars', () => {
    const [three, two] = level.stars
    expect(three).toBeLessThan(two)
    expect(two).toBeLessThan(level.yarnBalls)
    expect(three, 'three stars should take a near-best game').toBeLessThanOrEqual(level.solution.length + 1)
  })
  it('keeps every object apart, on its shelf and in view', () => {
    const { breakables, shelves, cushions } = level
    breakables.forEach((a, n) => {
      const { radius } = KINDS[a.kind]
      const shelf = shelves.find((s) => a.x - radius >= s.x - 6 && a.x + radius <= s.x + s.width + 6 &&
        Math.abs(a.y + radius - s.y) <= 4)
      expect(shelf, `${a.kind} at ${a.x},${a.y} on a shelf`).toBeDefined()
      expect(a.y - radius).toBeGreaterThan(50)
      expect(a.x + radius).toBeLessThan(WORLD.width - 20)
      expect(gap(a, START)).toBeGreaterThan(radius + 100)
      for (const c of cushions) expect(toCushion(a, c), `${a.kind} at ${a.x} from a cushion`).toBeGreaterThan(radius + CUSHION_RADIUS + BALL_RADIUS)
      for (const b of breakables.slice(n + 1)) {
        const nested = [a.kind, b.kind].sort().join() === 'dome,vase' && a.x === b.x
        if (!nested) expect(gap(a, b), `${a.kind} ${a.x} and ${b.kind} ${b.x}`).toBeGreaterThan(radius + KINDS[b.kind].radius + 3)
      }
    })
  })
})

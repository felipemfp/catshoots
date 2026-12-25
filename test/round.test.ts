import { describe, expect, it } from 'vitest'
import { aimFromDrag, type Level } from '../src/physics'
import { Round } from '../src/round'
import { LEVEL, SOLUTION } from '../src/level'

// Ways this can fail:
//  - firing twice at once, or with no yarn balls left
//  - losing while the last yarn ball is still flying
//  - the frame rate changes the outcome
//  - the shipped level can't be won, or falls to a single shot

const small: Level = {
  start: { x: 100, y: 300 }, yarnBalls: 2, goal: 1,
  breakables: [{ kind: 'mug', x: 300, y: 300 }], cushions: [],
}
const finish = (r: Round, ms = 1000 / 60) => { while (r.flight) r.advance(ms) }

describe('round', () => {
  it('allows one yarn ball in the air and spends one per shot', () => {
    const r = new Round(small)
    expect(r.shoot({ vx: 0, vy: -100 })).toBe(true)
    expect(r.shoot({ vx: 0, vy: -100 })).toBe(false)
    expect(r.yarnBalls).toBe(1)
  })
  it('is lost only once the last yarn ball has landed', () => {
    const r = new Round(small)
    r.shoot({ vx: 0, vy: -100 }); finish(r)
    expect(r.status).toBe('ready')
    r.shoot({ vx: 0, vy: -100 })
    expect(r.status).toBe('flying')
    finish(r)
    expect(r.status).toBe('lost')
    expect(r.shoot({ vx: 0, vy: -100 })).toBe(false)
  })
  it('is won when the last yarn ball reaches the goal', () => {
    const r = new Round(small)
    r.shoot({ vx: 0, vy: -100 }); finish(r)
    r.shoot({ vx: 900, vy: -100 }); finish(r)
    expect(r.status).toBe('won')
  })
  it('gives the same result at any frame rate', () => {
    const play = (ms: number) => {
      const r = new Round(LEVEL)
      r.shoot(aimFromDrag(...SOLUTION[0]!)!); finish(r, ms)
      return { broken: [...r.broken], trail: r.lastPath }
    }
    expect(play(1000 / 144)).toEqual(play(1000 / 60))
    expect(play(1000 / 20)).toEqual(play(1000 / 60))
  })
})

describe('the shipped level', () => {
  it('can be won with its yarn balls', () => {
    const r = new Round(LEVEL)
    for (const drag of SOLUTION) { r.shoot(aimFromDrag(...drag)!); finish(r) }
    expect(SOLUTION.length).toBeLessThanOrEqual(LEVEL.yarnBalls)
    expect(r.status).toBe('won')
  })
  it('never falls to a single shot', () => {
    // [-84, 118] is the best of all 38,571 whole-pixel drags: it breaks 11.
    const drags: [number, number][] = [[-84, 118]]
    for (let dx = -160; dx <= 0; dx += 8) for (let dy = -80; dy <= 160; dy += 8) drags.push([dx, dy])
    for (const [dx, dy] of drags) {
      const aim = aimFromDrag(dx, dy)
      if (!aim) continue
      const r = new Round(LEVEL)
      r.shoot(aim); finish(r, 100)
      expect(r.status, `drag ${dx},${dy}`).not.toBe('won')
    }
  })
  // The first version could be won by a perfect player but not by Felipe.
  it('is beatable, but not a giveaway, for someone with imperfect aim', () => {
    const wins = casualWinRate(150)
    expect(wins).toBeGreaterThan(0.45)
    expect(wins).toBeLessThan(0.85)
  }, 30_000) // under a second normally, longer on a busy machine
})

/** Share of games won by a player who picks the best of 4 imagined shots, then misses it by about 10px. */
function casualWinRate(games: number): number {
  let seed = 1
  const random = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32
  const miss = () => 10 * Math.sqrt(-2 * Math.log(random() + 1e-12)) * Math.cos(2 * Math.PI * random())
  const fire = (r: Round, dx: number, dy: number) => {
    const aim = aimFromDrag(dx, dy)
    if (aim) { r.shoot(aim); finish(r, 100) }
  }
  let won = 0
  for (let g = 0; g < games; g++) {
    const r = new Round(LEVEL)
    while (r.status === 'ready') {
      let best = { count: -1, dx: 0, dy: 0 }
      for (let k = 0; k < 4; k++) {
        const angle = ((-5 + random() * 70) * Math.PI) / 180
        const length = 90 + random() * 70
        const dx = -Math.cos(angle) * length
        const dy = Math.sin(angle) * length
        const imagined = new Round(LEVEL)
        r.broken.forEach((i) => imagined.broken.add(i))
        fire(imagined, dx, dy)
        if (imagined.broken.size > best.count) best = { count: imagined.broken.size, dx, dy }
      }
      fire(r, best.dx + miss(), best.dy + miss())
    }
    if (r.status === 'won') won++
  }
  return won / games
}

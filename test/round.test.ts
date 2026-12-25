import { describe, expect, it } from 'vitest'
import { type Breakable, type Level } from '../src/physics'
import { Round } from '../src/round'

// Ways this can fail:
//  - firing twice at once, or with no yarn balls left
//  - losing while the last yarn ball is still flying
//  - the frame rate changes the outcome
//  - a jar or clock pays out wrong, twice, or takes yarn balls below zero
//  - a jar broken by the last yarn ball doesn't save the round
//  - clocks or domes count toward the goal
//  - stars don't match the yarn balls used

const small = (over: Partial<Level> = {}): Level => ({
  start: { x: 100, y: 300 }, yarnBalls: 2, goal: 1, stars: [1, 2],
  breakables: [{ kind: 'mug', x: 300, y: 300 }], cushions: [], ...over,
})
const at = (kind: Breakable['kind'], x = 200, y = 300): Breakable => ({ kind, x, y })
const finish = (r: Round, ms = 1000 / 60) => { while (r.flight) r.advance(ms) }
const hit = (r: Round) => { r.shoot({ vx: 900, vy: -60 }); finish(r) }
const miss = (r: Round) => { r.shoot({ vx: 0, vy: -100 }); finish(r) }

describe('round', () => {
  it('allows one yarn ball in the air and spends one per shot', () => {
    const r = new Round(small())
    expect(r.shoot({ vx: 0, vy: -100 })).toBe(true)
    expect(r.shoot({ vx: 0, vy: -100 })).toBe(false)
    expect(r.yarnBalls).toBe(1)
  })
  it('is lost only once the last yarn ball has landed', () => {
    const r = new Round(small())
    miss(r)
    expect(r.status).toBe('ready')
    r.shoot({ vx: 0, vy: -100 })
    expect(r.status).toBe('flying')
    finish(r)
    expect(r.status).toBe('lost')
    expect(r.shoot({ vx: 0, vy: -100 })).toBe(false)
  })
  it('is won when the last yarn ball reaches the goal', () => {
    const r = new Round(small())
    miss(r); hit(r)
    expect(r.status).toBe('won')
  })
  it('gives the same result at any frame rate', () => {
    const level = small({
      goal: 9,
      breakables: [at('mug'), at('can', 330, 310), at('vase', 380, 320), at('jar', 450, 330), at('clock', 520, 350)],
      cushions: [{ x1: 700, y1: 200, x2: 700, y2: 500 }],
    })
    const play = (ms: number) => {
      const r = new Round(level)
      r.shoot({ vx: 900, vy: -60 }); finish(r, ms)
      return { broken: [...r.broken], trail: r.lastPath, left: r.yarnBalls }
    }
    expect(play(1000 / 60).broken.length).toBeGreaterThan(1)
    expect(play(1000 / 144)).toEqual(play(1000 / 60))
    expect(play(1000 / 20)).toEqual(play(1000 / 60))
  })
  it('starts a new trail with each throw', () => {
    const r = new Round(small())
    miss(r)
    r.shoot({ vx: 0, vy: -100 })
    expect(r.lastPath).toEqual([{ x: 100, y: 300 }])
  })
  it('flies at the same speed at any frame rate', () => {
    const steps = (ms: number) => {
      const r = new Round(small())
      r.shoot({ vx: 300, vy: -900 })
      for (let t = 0; t < 1000 - 1e-6; t += ms) r.advance(ms)
      return r.flight!.steps
    }
    for (const fps of [30, 60, 144]) expect(Math.abs(steps(1000 / fps) - 240), `${fps} fps`).toBeLessThanOrEqual(1)
  })
})

describe('yarn jars', () => {
  it('give one yarn ball back and count toward the goal', () => {
    const r = new Round(small({ breakables: [at('jar')] }))
    hit(r)
    expect([r.yarnBalls, r.score, r.status]).toEqual([2, 1, 'won'])
  })
  it('keep the round going when the last yarn ball breaks one', () => {
    const r = new Round(small({ yarnBalls: 1, goal: 2, breakables: [at('jar'), at('mug', 200, 100)] }))
    hit(r)
    expect([r.yarnBalls, r.status]).toEqual([1, 'ready'])
  })
  it('pay out when a can breaks them', () => {
    const r = new Round(small({ goal: 9, breakables: [at('can'), at('jar', 200, 350)] }))
    hit(r)
    expect(r.yarnBalls).toBe(2)
  })
})

describe('alarm clocks', () => {
  it('cost one yarn ball, once, and never count toward the goal', () => {
    const r = new Round(small({ yarnBalls: 4, breakables: [at('clock'), at('mug', 200, 100)] }))
    hit(r)
    expect([r.yarnBalls, r.score, r.status]).toEqual([2, 0, 'ready'])
    hit(r)
    expect(r.yarnBalls).toBe(1)
  })
  it('never take yarn balls below zero', () => {
    const r = new Round(small({ yarnBalls: 1, breakables: [at('clock'), at('mug', 200, 100)] }))
    hit(r)
    expect([r.yarnBalls, r.status]).toEqual([0, 'lost'])
  })
  it('count as used only when there was a yarn ball to lose', () => {
    const r = new Round(small({ yarnBalls: 2, breakables: [at('clock'), at('clock', 260), at('mug', 200, 100)] }))
    hit(r) // two clocks, but only one yarn ball left to take
    expect([r.thrown, r.lost, r.used]).toEqual([1, 1, 2])
  })
})

it('a broken dome does not count toward the goal', () => {
  const r = new Round(small({ breakables: [at('vase', 300, 309), at('dome', 300)] }))
  hit(r)
  expect([r.broken.size, r.score, r.status]).toEqual([1, 0, 'ready'])
})

describe('stars', () => {
  const level = (over: Partial<Level> = {}) => small({ yarnBalls: 5, stars: [2, 3], ...over })
  const after = (misses: number, l = level()) => {
    const r = new Round(l)
    for (let i = 0; i < misses; i++) miss(r)
    hit(r)
    return r
  }
  it('drop as more yarn balls are used', () => {
    expect([0, 1, 2, 3, 4].map((n) => after(n).stars)).toEqual([3, 3, 2, 1, 1])
    expect(after(2).used).toBe(3)
  })
  it('are zero until the level is won', () => {
    const r = new Round(level())
    expect(r.stars).toBe(0)
    miss(r)
    expect(r.stars).toBe(0)
  })
  it('count a yarn ball lost to a clock as used, and ignore ones a jar gave back', () => {
    const clock = after(1, level({ breakables: [at('clock'), at('mug', 240)] }))
    expect([clock.used, clock.stars]).toEqual([3, 2])
    const jar = after(1, level({ breakables: [at('jar')] }))
    expect([jar.used, jar.stars]).toEqual([2, 3])
  })
})

import { describe, expect, it } from 'vitest'
import source from '../src/physics?raw'
import {
  aimFromDrag, BLAST, KINDS, launch, MAX_DRAG, MAX_SPEED, MIN_DRAG, previewPath, step, STEP, WORLD,
  type Breakable, type Flight, type Level,
} from '../src/physics'

// Ways this can fail:
//  - the same shot gives different results
//  - a fast yarn ball skips through an object between two steps
//  - one object is broken, or slows the yarn ball, more than once
//  - light and heavy objects cost the wrong amount of speed
//  - a cushion bounces at the wrong angle, traps the yarn ball or adds speed
//  - a flight never ends
//  - the aim dots disagree with the real shot, or show too much of it
//  - a tap counts as a shot, or a long drag exceeds full power
//  - an explosion misses a neighbor, reaches too far, or stops short in a chain
//  - an explosion slows the yarn ball, or breaks something twice
//  - a dome lets the first hit through to the vase, by yarn ball or by blast

const level = (over: Partial<Level> = {}): Level => ({
  start: { x: 100, y: 300 }, yarnBalls: 3, goal: 1, stars: [1, 2], breakables: [], cushions: [], ...over,
})
const speed = (f: Flight) => Math.sqrt(f.vx * f.vx + f.vy * f.vy)

function fly(l: Level, vx: number, vy: number) {
  const f = launch(l, { vx, vy })
  const broken = new Set<number>()
  const path = [{ x: f.x, y: f.y }]
  const hits: number[] = []
  let steps = 0
  while (!f.done && steps < 100_000) {
    for (const e of step(f, l, broken)) if (e.type === 'break') hits.push(e.index)
    path.push({ x: f.x, y: f.y })
    steps++
  }
  return { f, broken, path, hits, steps }
}

describe('aiming', () => {
  it('shoots opposite to the drag, with power set by its length', () => {
    const v = aimFromDrag(-MAX_DRAG / 2, 0)!
    expect(v.vx).toBeCloseTo(MAX_SPEED / 2)
    expect(v.vy).toBeCloseTo(0)
  })
  it('caps power but keeps direction on a long drag', () => {
    const v = aimFromDrag(-3000, 4000)!
    expect(v.vx).toBeCloseTo(MAX_SPEED * 0.6)
    expect(v.vy).toBeCloseTo(-MAX_SPEED * 0.8)
  })
  it('ignores a tap', () => {
    expect(aimFromDrag(0, 0)).toBeNull()
    expect(aimFromDrag(3, -4)).toBeNull()
    expect(aimFromDrag(11, 0)).toBeNull() // fingers wobble about this much
    expect(aimFromDrag(MIN_DRAG, 0)).not.toBeNull()
  })
})

describe('breaking objects', () => {
  // A yarn ball placed just short of one object, so gravity barely matters.
  const loss = (kind: Breakable['kind']) => {
    const l = level({ breakables: [{ kind, x: 160, y: 300 }] })
    const f = launch(l, { vx: 800, vy: 0 })
    const broken = new Set<number>()
    for (;;) {
      const before = { ...f }
      const events = step(f, l, broken)
      if (events.length) {
        const free = { ...before, vy: before.vy + 900 * STEP } as Flight
        return speed(f) / speed(free)
      }
      if (f.done) throw new Error('missed')
    }
  }
  it('a mug costs 5% of speed', () => expect(loss('mug')).toBeCloseTo(0.95, 5))
  it('a vase costs 30% of speed', () => expect(loss('vase')).toBeCloseTo(0.7, 5))
  it('cans and jars are light, clocks are heavy', () => {
    expect(loss('can')).toBeCloseTo(0.95, 5)
    expect(loss('jar')).toBeCloseTo(0.95, 5)
    expect(loss('clock')).toBeCloseTo(0.7, 5)
  })

  it('breaks each object once', () => {
    const l = level({ breakables: [{ kind: 'mug', x: 200, y: 300 }] })
    expect(fly(l, 700, 0).hits).toEqual([0])
  })
  it('passes freely through objects that are already broken', () => {
    const l = level({ breakables: [{ kind: 'vase', x: 160, y: 300 }] })
    const f = launch(l, { vx: 800, vy: 0 })
    const g = launch(level(), { vx: 800, vy: 0 })
    for (let i = 0; i < 60; i++) { step(f, l, new Set([0])); step(g, level(), new Set()) }
    expect(f).toEqual(g)
  })
  it('never skips an object on its path at full power', () => {
    for (let x = 150; x < 260; x += 0.5) {
      const l = level({ breakables: [{ kind: 'mug', x, y: 300 }] })
      expect(fly(l, MAX_SPEED, 0).hits).toEqual([0])
    }
  })
})

describe('soda cans', () => {
  const can: Breakable = { kind: 'can', x: 200, y: 300 }
  /** Everything one shot at the can breaks, as [index, wave]. */
  const blast = (others: Breakable[], broken = new Set<number>()) => {
    const l = level({ breakables: [can, ...others] })
    const f = launch(l, { vx: 800, vy: 0 })
    for (;;) {
      const events = step(f, l, broken)
      if (events.length) return { events: events.map((e) => [e.index, e.type === 'break' ? e.wave : -1]), f, broken }
      if (f.done) throw new Error('missed')
    }
  }
  const edge = BLAST + KINDS.mug.radius

  it('break neighbors the blast touches, and nothing past it', () => {
    const { events, broken } = blast([
      { kind: 'mug', x: 200, y: 300 - edge + 1 },
      { kind: 'mug', x: 200, y: 300 - edge - 1 },
    ])
    expect(events).toEqual([[0, 0], [1, 1]])
    expect([...broken]).toEqual([0, 1])
  })
  it('set each other off, one wave at a time', () => {
    const { events } = blast([
      { kind: 'can', x: 200, y: 230 }, { kind: 'can', x: 200, y: 160 }, { kind: 'mug', x: 200, y: 90 },
    ])
    expect(events).toEqual([[0, 0], [1, 1], [2, 2], [3, 3]])
  })
  it('break each neighbor once, even between two cans', () => {
    const { events } = blast([{ kind: 'can', x: 250, y: 300 }, { kind: 'mug', x: 225, y: 340 }])
    expect(events.map(([i]) => i).sort()).toEqual([0, 1, 2])
  })
  it('break every neighbor, however many there are', () => {
    const ring: Breakable[] = [0, 1, 2, 3, 4, 5].map((i) => ({
      kind: 'mug', x: 200 + 70 * Math.cos((i * Math.PI) / 3), y: 300 + 70 * Math.sin((i * Math.PI) / 3),
    }))
    const { broken } = blast(ring.filter((m) => m.x > 170))
    expect(broken.size).toBe(1 + ring.filter((m) => m.x > 170).length)
  })
  it('do not slow the yarn ball for what the blast breaks', () => {
    const vase: Breakable = { kind: 'vase', x: 200, y: 370 }
    expect(blast([vase]).f).toEqual(blast([]).f)
  })
  it('do nothing for objects that are already broken', () => {
    expect(blast([{ kind: 'mug', x: 200, y: 340 }], new Set([1])).events).toEqual([[0, 0]])
  })
  it('only break the dome, not the vase inside it', () => {
    const { events } = blast([{ kind: 'vase', x: 270, y: 309 }, { kind: 'dome', x: 270, y: 300 }])
    expect(events).toEqual([[0, 0], [2, 1]])
  })
})

describe('glass domes', () => {
  const covered = level({
    start: { x: 100, y: 300 },
    breakables: [{ kind: 'vase', x: 300, y: 309 }, { kind: 'dome', x: 300, y: 300 }],
  })
  it('stop the first yarn ball and save the vase, from every side', () => {
    for (let a = 0; a < 360; a += 5) {
      const [x, y] = [Math.cos((a * Math.PI) / 180), Math.sin((a * Math.PI) / 180)]
      const l = { ...covered, start: { x: 300 + x * 90, y: 300 + y * 90 } }
      const { f, hits } = fly(l, -x * MAX_SPEED, -y * MAX_SPEED)
      expect(hits, `from ${a} degrees`).toEqual([1])
      expect(f.done).toBe(true)
    }
  })
  it('let the second yarn ball break the vase', () => {
    const f = launch(covered, { vx: 900, vy: -80 })
    const broken = new Set([1])
    while (!f.done) step(f, covered, broken)
    expect(broken.has(0)).toBe(true)
  })
})

describe('cushions', () => {
  it('mirrors the angle off a tilted cushion and never adds speed', () => {
    // 45 degree cushion: a rightward shot should leave straight up or down.
    const l = level({ cushions: [{ x1: 200, y1: 380, x2: 360, y2: 220 }] })
    const f = launch(l, { vx: MAX_SPEED, vy: 0 })
    for (;;) {
      const before = { ...f }
      const events = step(f, l, new Set())
      if (events.some((e) => e.type === 'bounce')) {
        const vyIn = before.vy + 900 * STEP
        const keep = speed(f) / Math.sqrt(before.vx ** 2 + vyIn ** 2)
        expect(keep).toBeLessThanOrEqual(1)
        expect(f.vx / keep).toBeCloseTo(-vyIn, 5)
        expect(f.vy / keep).toBeCloseTo(-before.vx, 5)
        return
      }
      if (f.done) throw new Error('missed')
    }
  })
  it('never lets the yarn ball through, from any angle', () => {
    const l = level({ cushions: [{ x1: 300, y1: -4000, x2: 300, y2: 4000 }] })
    for (let vy = -1000; vy <= 1000; vy += 50) {
      const { path } = fly(l, 450, vy)
      expect(Math.max(...path.map((p) => p.x))).toBeLessThan(300)
    }
  })
  it('leaves a yarn ball alone once it is moving away', () => {
    const l = level({ start: { x: 300, y: 285 }, cushions: [{ x1: 200, y1: 300, x2: 400, y2: 300 }] })
    const f = launch(l, { vx: 0, vy: -500 })
    expect(step(f, l, new Set())).toEqual([])
    expect(f.vy).toBeLessThan(-490)
  })
  it('ends the flight soon after the yarn ball comes to rest', () => {
    const l = level({ cushions: [{ x1: 0, y1: 400, x2: 960, y2: 400 }] })
    const { f, steps } = fly(l, 0, 0)
    expect(f.done).toBe(true)
    expect(steps * STEP).toBeLessThan(7)
  })
  it('bounces off a rounded end', () => {
    const l = level({ cushions: [{ x1: 300, y1: 300, x2: 400, y2: 300 }] })
    const { path } = fly(l, MAX_SPEED, 0)
    expect(Math.max(...path.map((p) => p.x))).toBeLessThan(300)
  })
})

describe('flight', () => {
  it('always ends, even resting on a cushion or trapped in a corner', () => {
    const cushions = [
      { x1: 0, y1: 400, x2: 960, y2: 400 },
      { x1: 20, y1: 0, x2: 20, y2: 400 },
      { x1: 900, y1: 0, x2: 900, y2: 400 },
    ]
    for (const [vx, vy] of [[0, 0], [500, -500], [1000, 100]] as const) {
      const { f, steps } = fly(level({ cushions }), vx, vy)
      expect(f.done).toBe(true)
      expect(steps * STEP).toBeLessThanOrEqual(8.01)
    }
  })
  it('comes back down after leaving the top of the screen', () => {
    const { path } = fly(level(), 200, -1050)
    expect(Math.min(...path.map((p) => p.y))).toBeLessThan(0)
    expect(path.at(-1)!.y).toBeGreaterThan(WORLD.height)
  })
  it('gives the same result for the same shot', () => {
    const l = level({
      breakables: [{ kind: 'mug', x: 250, y: 280 }, { kind: 'vase', x: 420, y: 260 }],
      cushions: [{ x1: 560, y1: 200, x2: 620, y2: 340 }],
    })
    expect(fly(l, 820, -210)).toEqual(fly(l, 820, -210))
  })
})

describe('aim preview', () => {
  it('matches the real shot exactly and shows about a fifth of the open arc', () => {
    const l = level({ breakables: [{ kind: 'vase', x: 160, y: 290 }] })
    const v = { vx: 600, vy: -500 }
    const dots = previewPath(l, v, new Set())
    const real = fly(l, v.vx, v.vy).path
    expect(dots).toEqual(real.slice(0, dots.length))
    const open = fly(level(), v.vx, v.vy).path.length
    expect(dots.length / open).toBeGreaterThan(0.17)
    expect(dots.length / open).toBeLessThan(0.23)
  })
  it('matches the real shot past objects that are already broken', () => {
    const l = level({ breakables: [{ kind: 'vase', x: 160, y: 290 }] })
    const v = { vx: 600, vy: -500 }
    const dots = previewPath(l, v, new Set([0]))
    expect(dots).toEqual(fly(level(), v.vx, v.vy).path.slice(0, dots.length))
  })
  it('does not break anything while aiming', () => {
    const l = level({ breakables: [{ kind: 'mug', x: 160, y: 300 }] })
    const broken = new Set<number>()
    previewPath(l, { vx: 900, vy: 0 }, broken)
    expect(broken.size).toBe(0)
  })
})

it('uses only math that every browser rounds the same way', () => {
  const code = source.replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, '')
  const used = [...new Set([...code.matchAll(/Math\.(\w+)/g)].map((m) => m[1]))].sort()
  expect(used).toEqual(['max', 'min', 'sqrt'])
  expect(code).not.toMatch(/\*\*|Date|performance/)
})

import { describe, expect, it } from 'vitest'
import { FACE, joints, RELEASE, REST, swing, windUp, type Pose } from '../src/arm'
import { LEVEL } from '../src/level'
import { aimFromDrag, BALL_RADIUS, type Velocity } from '../src/physics'

// Ways this can fail:
//  - the yarn ball leaves the paw somewhere other than where the shot starts, and jumps
//  - the paw teleports partway through the throw
//  - the throw goes underarm
//  - the paw or yarn ball hides the eyes while the player is aiming
//  - a strong shot winds up no further than a weak one

const aims: Velocity[] = []
for (let dx = -200; dx <= 200; dx += 20) for (let dy = -200; dy <= 200; dy += 20) {
  const v = aimFromDrag(dx, dy)
  if (v) aims.push(v)
}
const hand = (p: Pose) => joints(p).hand
const EYES_LEFT = FACE.x - 13
const throwPath = (from: Pose) => Array.from({ length: 61 }, (_, i) => hand(swing(from, i / 60)))

describe('throwing arm', () => {
  it('lets go exactly where the shot starts, whatever the wind-up', () => {
    for (const from of [REST, ...aims.map(windUp)]) {
      expect(hand(swing(from, 1)).x).toBeCloseTo(LEVEL.start.x, 6)
      expect(hand(swing(from, 1)).y).toBeCloseTo(LEVEL.start.y, 6)
    }
    expect(hand(RELEASE).x).toBeCloseTo(LEVEL.start.x, 6)
  })
  it('moves smoothly from the wind-up to letting go', () => {
    for (const v of aims) {
      const from = windUp(v)
      const path = throwPath(from)
      expect(path[0]).toEqual(hand(from))
      for (let i = 1; i < path.length; i++) {
        const a = path[i - 1]!, b = path[i]!
        expect(Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2)).toBeLessThan(12)
      }
    }
  })
  it('throws overarm: from behind the head, over the top, and out in front', () => {
    for (const v of aims) {
      const from = windUp(v)
      const path = throwPath(from)
      expect(path[0]!.x).toBeLessThan(FACE.x - 15)
      expect(Math.min(...path.map((p) => p.y))).toBeLessThan(FACE.y - 15)
      expect(Math.max(...path.map((p) => p.y))).toBeLessThan(joints(from).shoulder.y)
    }
  })
  it('keeps the eyes in view while aiming and at rest', () => {
    for (const v of aims) expect(hand(windUp(v)).x + BALL_RADIUS).toBeLessThan(EYES_LEFT)
    expect(hand(REST).y - BALL_RADIUS).toBeGreaterThan(FACE.y + FACE.ry)
  })
  it('winds up further back for a stronger shot', () => {
    const xs = [40, 80, 120, 160].map((d) => hand(windUp(aimFromDrag(-d, d / 2)!)).x)
    for (let i = 1; i < xs.length; i++) expect(xs[i]!).toBeLessThan(xs[i - 1]! - 0.5)
  })
})

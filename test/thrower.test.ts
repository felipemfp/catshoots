import { describe, expect, it } from 'vitest'
import { joints, RELEASE, REST } from '../src/arm'
import { aimFromDrag } from '../src/physics'
import { FOLLOW_MS, PACE, SWING_MS, Thrower } from '../src/thrower'

// Ways this can fail:
//  - the yarn ball flies before the paw lets go, or never flies
//  - time is lost or gained when a frame straddles the release
//  - a second throw soon after the first runs the arm backwards
//  - Retry leaves the arm stuck mid-throw

const aim = aimFromDrag(-88, 112)!
const FRAME = 1000 / 60
const run = (t: Thrower, ms: number, aiming: typeof aim | null, flying: boolean) => {
  for (let left = ms; left > 0; left -= FRAME) t.update(Math.min(left, FRAME), aiming, flying)
}
const cocked = () => {
  const t = new Thrower()
  run(t, 500, aim, false)
  return t
}

describe('thrower', () => {
  it('holds the yarn ball until the paw lets go, then flies it at full pace', () => {
    const t = cocked()
    t.release(aim)
    expect(t.update(SWING_MS - 1, null, true)).toBe(0)
    expect(t.holding).toBe(true)
    expect(t.update(11, null, true)).toBeCloseTo(10 * PACE)
    expect(t.holding).toBe(false)
    expect(t.pose).toEqual(RELEASE)
    expect(t.update(16, null, true)).toBeCloseTo(16 * PACE)
  })
  it('follows through, then comes back to rest the short way round', () => {
    const t = cocked()
    t.release(aim)
    run(t, SWING_MS + FOLLOW_MS, null, true)
    expect(joints(t.pose).hand.y).toBeGreaterThan(joints(t.pose).shoulder.y)
    run(t, 1000, null, true)
    expect(t.pose.upper).toBeCloseTo(REST.upper, 1)
    expect(t.pose.fore).toBeCloseTo(REST.fore, 1)
  })
  it('throws overarm again straight after a very short flight', () => {
    for (let gap = 0; gap <= FOLLOW_MS + 60; gap += 10) {
      const t = cocked()
      t.release(aim)
      run(t, SWING_MS + gap, null, true)
      t.release(aim)
      let before = t.pose.upper
      let highest = Infinity
      while (t.holding) {
        t.update(5, null, true)
        expect(t.pose.upper, `gap ${gap}`).toBeGreaterThanOrEqual(before)
        before = t.pose.upper
        const { shoulder, hand } = joints(t.pose)
        highest = Math.min(highest, hand.y - shoulder.y)
      }
      expect(highest, `gap ${gap}`).toBeLessThan(-40)
    }
  })
  it('throws overarm on a quick flick, before the arm has had time to cock', () => {
    const t = new Thrower()
    t.release(aim)
    let highest = Infinity
    let last = joints(t.pose).hand
    while (t.holding) {
      t.update(2, null, true)
      const { shoulder, hand } = joints(t.pose)
      highest = Math.min(highest, hand.y - shoulder.y)
      expect(Math.sqrt((hand.x - last.x) ** 2 + (hand.y - last.y) ** 2)).toBeLessThan(12)
      last = hand
    }
    expect(highest).toBeLessThan(-40)
    expect(t.pose).toEqual(RELEASE)
  })
  it('stops a throw on reset and settles back to rest', () => {
    const t = cocked()
    t.release(aim)
    t.update(60, null, true)
    t.reset()
    expect(t.holding).toBe(false)
    run(t, 1000, null, false)
    expect(t.pose.upper).toBeCloseTo(REST.upper, 1)
  })
})

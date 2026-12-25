import { LEVEL } from './level'
import { MAX_SPEED, type Point, type Velocity } from './physics'

// How the cat stands and throws. Only for show: the shot itself is in physics.ts.
// The cat faces right, so its right arm is the one nearest us, in front of the body.

/** Joint angles in degrees, clockwise from pointing right. `lean` tips the whole cat forward. */
export interface Pose { upper: number; fore: number; lean: number }

const { start } = LEVEL
export const FACE = { x: start.x - 54, y: start.y - 6, rx: 31, ry: 27 }
/** The cat leans from its feet. */
export const FEET: Point = { x: FACE.x - 2, y: FACE.y + 114 }
const SHOULDER: Point = { x: FACE.x + 3, y: FACE.y + 41 }
const UPPER_LENGTH = 33
const FORE_LENGTH = 34

const RADIANS = Math.PI / 180
const mix = (a: number, b: number, t: number) => a + (b - a) * t

/** Arm hanging, forearm forward, holding the next yarn ball. */
export const REST: Pose = { upper: 105, fore: 12, lean: 0 }
/** Paw cocked beside the back of the head. */
const COCKED_SOFT: Pose = { upper: 203, fore: -103, lean: -1 }
const COCKED_HARD: Pose = { upper: 184, fore: -117, lean: -6 }
/** The arm carries on down and across after letting go. */
export const FOLLOW_THROUGH: Pose = { upper: 395, fore: 62, lean: 7 }
/** The paw is exactly where the shot starts. */
export const RELEASE: Pose = reachFor(start, 5)

export function joints({ upper, fore, lean }: Pose): { shoulder: Point; elbow: Point; hand: Point } {
  const shoulder = leaned(SHOULDER, lean)
  const elbow = along(shoulder, upper, UPPER_LENGTH)
  return { shoulder, elbow, hand: along(elbow, fore, FORE_LENGTH) }
}

/** Cocks the arm to throw, further back for more power. */
export function windUp({ vx, vy }: Velocity): Pose {
  return blend(COCKED_SOFT, COCKED_HARD, Math.sqrt(vx * vx + vy * vy) / MAX_SPEED)
}

/**
 * The throw, from `t` = 0 (cocked) to 1 (let go). The body goes first, then the elbow,
 * and the forearm whips through last.
 */
export function swing(from: Pose, t: number): Pose {
  if (t >= 1) return RELEASE
  return {
    lean: mix(from.lean, RELEASE.lean, t * (2 - t)),
    upper: mix(from.upper, RELEASE.upper, t * t * (3 - 2 * t)),
    fore: mix(from.fore, RELEASE.fore, t * t * t),
  }
}

export function blend(a: Pose, b: Pose, t: number): Pose {
  return { upper: mix(a.upper, b.upper, t), fore: mix(a.fore, b.fore, t), lean: mix(a.lean, b.lean, t) }
}

function along(from: Point, angle: number, length: number): Point {
  return { x: from.x + Math.cos(angle * RADIANS) * length, y: from.y + Math.sin(angle * RADIANS) * length }
}

function leaned(p: Point, lean: number): Point {
  const cos = Math.cos(lean * RADIANS)
  const sin = Math.sin(lean * RADIANS)
  const x = p.x - FEET.x
  const y = p.y - FEET.y
  return { x: FEET.x + x * cos - y * sin, y: FEET.y + x * sin + y * cos }
}

/** Bends the elbow so the paw lands on `target`. */
function reachFor(target: Point, lean: number): Pose {
  const shoulder = leaned(SHOULDER, lean)
  const dx = target.x - shoulder.x
  const dy = target.y - shoulder.y
  const distance = Math.sqrt(dx * dx + dy * dy)
  const cosBend = (UPPER_LENGTH ** 2 + distance ** 2 - FORE_LENGTH ** 2) / (2 * UPPER_LENGTH * distance)
  const upper = Math.atan2(dy, dx) / RADIANS + Math.acos(cosBend) / RADIANS
  const elbow = along(shoulder, upper, UPPER_LENGTH)
  const fore = Math.atan2(target.y - elbow.y, target.x - elbow.x) / RADIANS
  return { upper: upper + 360, fore, lean }
}

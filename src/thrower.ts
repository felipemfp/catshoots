import { blend, FOLLOW_THROUGH, REST, swing, windUp, type Pose } from './arm'
import type { Velocity } from './physics'

/** Plays flights faster than real time. Arcs don't change, so neither does aiming. */
export const PACE = 1.5
export const SWING_MS = 130
export const FOLLOW_MS = 170
/** How quickly the arm settles into a new pose. */
const EASE_MS = 60
/** The share of the swing spent catching up to the cocked pose, if it isn't there yet. */
const COCK_SHARE = 0.4

/** Moves the arm through a throw, and holds the shot back until the paw lets go. */
export class Thrower {
  pose: Pose = REST
  private swinging: { from: Pose; cocked: Pose; ms: number } | null = null
  private followMs = 0

  /** True from release until the yarn ball leaves the paw. */
  get holding(): boolean {
    return this.swinging !== null
  }

  release(shot: Velocity) {
    this.unwind()
    this.swinging = { from: this.pose, cocked: windUp(shot), ms: 0 }
  }

  reset() {
    this.swinging = null
    this.followMs = 0
  }

  /** Returns how many milliseconds of flight to play: none while the paw still holds on. */
  update(ms: number, aiming: Velocity | null, flying: boolean): number {
    if (this.swinging) {
      this.swinging.ms += ms
      const { from, cocked } = this.swinging
      const t = Math.min(1, this.swinging.ms / SWING_MS)
      // On a quick flick the arm isn't cocked yet, so it catches up as the swing starts.
      this.pose = t < COCK_SHARE ? blend(from, swing(cocked, t), t / COCK_SHARE) : swing(cocked, t)
      const spare = this.swinging.ms - SWING_MS
      if (spare < 0) return 0
      this.swinging = null
      this.followMs = FOLLOW_MS
      return spare * PACE
    }

    let target = aiming && !flying ? windUp(aiming) : REST
    if (this.followMs > 0) {
      this.followMs -= ms
      target = FOLLOW_THROUGH
    } else {
      this.unwind()
    }
    this.pose = blend(this.pose, target, 1 - Math.exp(-ms / EASE_MS))
    return ms * PACE
  }

  /** A throw takes the arm full circle. Same pose, but counted from zero again. */
  private unwind() {
    if (this.pose.upper > 270) this.pose = { ...this.pose, upper: this.pose.upper - 360 }
  }
}

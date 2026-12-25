// The yarn ball simulation. No Phaser and no DOM, so it runs in tests as is.
//
// Same shot, same result: fixed steps, no randomness, and only + - * / and sqrt,
// which every browser must round identically. Math.sin, cos and hypot may differ
// between browsers, so don't use them here.

export const WORLD = { width: 960, height: 540 }
export const STEP = 1 / 240
export const GRAVITY = 900
export const MAX_SPEED = 1100
export const BALL_RADIUS = 10
export const CUSHION_RADIUS = 12

/** Drag lengths in CSS pixels, so aiming feels the same at any screen size. */
export const MAX_DRAG = 160
export const MIN_DRAG = 12

/** `loss` is the share of speed a break costs. */
export const KINDS = {
  mug: { radius: 18, loss: 0.05 },
  vase: { radius: 25, loss: 0.3 },
  /** Explodes and breaks its neighbors. */
  can: { radius: 17, loss: 0.05 },
  /** Gives a yarn ball back. */
  jar: { radius: 19, loss: 0.05 },
  /** Best left alone: costs a yarn ball. */
  clock: { radius: 20, loss: 0.3 },
  /** Covers a vase. The first hit breaks only the dome, and stops the yarn ball. */
  dome: { radius: 38, loss: 1 },
} as const

/** How far a can's blast reaches. It breaks everything it touches. */
export const BLAST = 70

const BOUNCE_KEEP = 0.9
const PREVIEW_SHARE = 0.2
const MAX_STEPS = 8 / STEP
/** Below this speed after a bounce, the yarn ball has come to rest. */
const REST_SPEED = 40
const MARGIN = 40

export type Kind = keyof typeof KINDS
export interface Point { x: number; y: number }
export interface Velocity { vx: number; vy: number }
export interface Breakable extends Point { kind: Kind }
export interface Cushion { x1: number; y1: number; x2: number; y2: number }
export interface Level {
  start: Point
  yarnBalls: number
  goal: number
  /** Most yarn balls used that still earn three stars, and two. */
  stars: readonly [three: number, two: number]
  breakables: readonly Breakable[]
  cushions: readonly Cushion[]
}
export interface Flight extends Point, Velocity { steps: number; done: boolean }
/** `wave` is 0 for what the yarn ball hits, then counts up as cans set each other off. */
export type FlightEvent = { type: 'break'; index: number; wave: number } | { type: 'bounce'; index: number }

/** Slingshot aim: the shot goes opposite to the drag. Null means too short to count. */
export function aimFromDrag(dx: number, dy: number): Velocity | null {
  const length = Math.sqrt(dx * dx + dy * dy)
  if (length < MIN_DRAG) return null
  const speed = (Math.min(length, MAX_DRAG) / MAX_DRAG) * MAX_SPEED
  return { vx: (-dx / length) * speed, vy: (-dy / length) * speed }
}

export function launch(level: Level, v: Velocity): Flight {
  return { x: level.start.x, y: level.start.y, vx: v.vx, vy: v.vy, steps: 0, done: false }
}

/** Moves the flight one step and adds anything it breaks to `broken`. */
export function step(f: Flight, level: Level, broken: Set<number>): FlightEvent[] {
  const events: FlightEvent[] = []
  if (f.done) return events

  f.vy += GRAVITY * STEP
  f.x += f.vx * STEP
  f.y += f.vy * STEP
  f.steps++

  for (let index = 0; index < level.breakables.length && !f.done; index++) {
    const b = level.breakables[index]!
    if (broken.has(index)) continue
    const { radius, loss } = KINDS[b.kind]
    if (!within(f, b, radius + BALL_RADIUS) || isCovered(b, level, broken)) continue
    f.vx *= 1 - loss
    f.vy *= 1 - loss
    if (b.kind === 'dome') f.done = true
    events.push(...smash(index, level, broken))
  }
  if (f.done) return events

  level.cushions.forEach((c, index) => {
    if (bounce(f, c)) events.push({ type: 'bounce', index })
  })

  const outside = f.x < -MARGIN || f.x > WORLD.width + MARGIN || f.y > WORLD.height + MARGIN
  if (outside || f.steps >= MAX_STEPS) f.done = true
  return events
}

/** Breaks one object and, if it is a can, everything its blast sets off. */
function smash(first: number, level: Level, broken: Set<number>): FlightEvent[] {
  const events: { type: 'break'; index: number; wave: number }[] = [{ type: 'break', index: first, wave: 0 }]
  broken.add(first)
  for (const { index, wave } of events) { // grows while it runs, as cans set off cans
    const can = level.breakables[index]!
    if (can.kind !== 'can') continue
    // Decided before anything breaks, so one blast can't break a dome and the vase inside it.
    const caught = level.breakables.flatMap((b, i) =>
      !broken.has(i) && within(can, b, BLAST + KINDS[b.kind].radius) && !isCovered(b, level, broken) ? [i] : [])
    for (const i of caught) {
      broken.add(i)
      events.push({ type: 'break', index: i, wave: wave + 1 })
    }
  }
  return events
}

function isCovered(b: Breakable, level: Level, broken: ReadonlySet<number>): boolean {
  return b.kind !== 'dome' && level.breakables.some((d, i) =>
    d.kind === 'dome' && !broken.has(i) && within(d, b, KINDS.dome.radius))
}

function within(a: Point, b: Point, reach: number): boolean {
  const dx = a.x - b.x
  const dy = a.y - b.y
  return dx * dx + dy * dy < reach * reach
}

function bounce(f: Flight, c: Cushion): boolean {
  const ex = c.x2 - c.x1
  const ey = c.y2 - c.y1
  const along = ((f.x - c.x1) * ex + (f.y - c.y1) * ey) / (ex * ex + ey * ey)
  const t = Math.max(0, Math.min(1, along))
  const px = c.x1 + ex * t
  const py = c.y1 + ey * t
  const dx = f.x - px
  const dy = f.y - py
  const distance = Math.sqrt(dx * dx + dy * dy)
  const reach = CUSHION_RADIUS + BALL_RADIUS
  if (distance >= reach || distance === 0) return false

  const nx = dx / distance
  const ny = dy / distance
  const into = f.vx * nx + f.vy * ny
  if (into >= 0) return false // already leaving

  f.vx = (f.vx - 2 * into * nx) * BOUNCE_KEEP
  f.vy = (f.vy - 2 * into * ny) * BOUNCE_KEEP
  f.x = px + nx * reach
  f.y = py + ny * reach
  if (f.vx * f.vx + f.vy * f.vy < REST_SPEED * REST_SPEED) f.done = true
  return true
}

/**
 * The first stretch of the real shot. Its length comes from the arc in empty air,
 * so the number of dots never gives away what the shot will hit later.
 */
export function previewPath(level: Level, v: Velocity, broken: ReadonlySet<number>): Point[] {
  const open: Level = { ...level, breakables: [], cushions: [] }
  const free = launch(open, v)
  while (!free.done) step(free, open, new Set())

  const real = launch(level, v)
  const trial = new Set(broken)
  const path: Point[] = [{ x: real.x, y: real.y }]
  while (!real.done && path.length < free.steps * PREVIEW_SHARE) {
    step(real, level, trial)
    path.push({ x: real.x, y: real.y })
  }
  return path
}

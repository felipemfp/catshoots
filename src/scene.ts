import Phaser from 'phaser'
import { FACE, FEET, joints } from './arm'
import { LEVEL, SHELVES } from './level'
import {
  BALL_RADIUS, CUSHION_RADIUS, KINDS, previewPath, WORLD,
  type Breakable, type Kind, type Point, type Velocity,
} from './physics'
import { Round } from './round'
import { Thrower } from './thrower'

type Graphics = Phaser.GameObjects.Graphics

/** The canvas has twice the world's pixels, so it stays sharp on dense screens. */
export const RESOLUTION = 2
const FUR = 0xf08a3c
const FUR_DARK = 0xc96a22
const FUR_LIGHT = 0xffe2bd
const YARN = 0xd62f4b
const YARN_DARK = 0x8c1730
const YARN_LIGHT = 0xff9fae
const DOT_EVERY = 6
const TRAIL_EVERY = 4
const MUG_COLORS = [0xe4572e, 0x2e86ab, 0xf3a712, 0x4caf7d]
const VASE_COLOR = 0x6d4fc2

/** Draws a round and feeds it time. The rules live in Round and physics. */
export class GameScene extends Phaser.Scene {
  round = new Round(LEVEL)
  onChange: () => void = () => {}
  onReady: () => void = () => {}

  private aiming: Velocity | null = null
  private objects: Graphics[] = []
  private ball!: Graphics
  private armArt!: Graphics
  private cat!: Phaser.GameObjects.Container
  private readonly thrower = new Thrower()
  private dots!: Graphics
  private trail!: Graphics
  private readonly calm = window.matchMedia('(prefers-reduced-motion: reduce)')

  constructor() {
    super('game')
  }

  create() {
    this.cameras.main.setZoom(RESOLUTION).centerOn(WORLD.width / 2, WORLD.height / 2)
    this.drawRoom()
    this.trail = this.add.graphics()
    this.objects = LEVEL.breakables.map((b, i) => this.drawBreakable(b, i))
    this.drawCushions()
    this.drawCat()
    this.armArt = this.add.graphics()
    this.dots = this.add.graphics()
    this.ball = this.add.graphics()
    drawYarn(this.ball)
    this.onChange()
    this.onReady()
  }

  override update(_time: number, delta: number) {
    // After a stall, carry on from where things were instead of jumping ahead.
    const flying = this.round.flight !== null
    const flightMs = this.thrower.update(Math.min(delta, 100), this.aiming, flying)
    this.drawArm()
    if (flying && !this.thrower.holding) this.fly(flightMs)
  }

  private fly(ms: number) {
    const events = this.round.advance(ms)
    for (const e of events) if (e.type === 'break') this.shatter(e.index)

    const { flight, lastPath } = this.round
    if (flight) this.ball.setPosition(flight.x, flight.y).setRotation(flight.steps / 30)
    this.drawTrail(lastPath)
    if (events.length || !flight) this.onChange()
    if (!flight) this.aim(this.aiming) // a drag begun mid-flight gets its dots now
  }

  aim(v: Velocity | null) {
    this.aiming = v
    this.dots.clear()
    if (!v || this.round.status !== 'ready') return
    previewPath(LEVEL, v, this.round.broken).forEach((p, i) => {
      if (i % DOT_EVERY === 0 && i > 0) {
        this.dots.fillStyle(0x2b2036).fillCircle(p.x, p.y, 4)
        this.dots.fillStyle(0xffffff).fillCircle(p.x, p.y, 2.5)
      }
    })
  }

  shoot(v: Velocity) {
    this.aim(null)
    if (!this.round.shoot(v)) return
    this.thrower.release(v)
    this.onChange()
  }

  /** Starts over at once. The last shot's trail stays, to correct against. */
  retry() {
    this.round = new Round(LEVEL)
    this.aim(null)
    this.thrower.reset()
    this.objects.forEach((o) => o.setVisible(true))
    this.onChange()
  }

  private shatter(index: number) {
    const b = LEVEL.breakables[index]!
    this.objects[index]!.setVisible(false)
    const color = colorOf(b.kind, index)
    const heavy = b.kind === 'vase'
    const count = heavy ? 11 : 7
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2
      const size = heavy ? 9 : 6
      const shard = this.add.graphics({ x: b.x, y: b.y })
      shard.fillStyle(color).fillTriangle(-size, size / 2, size, size / 2, size / 4, -size)
      shard.setRotation(angle)
      const reach = this.calm.matches ? 0 : KINDS[b.kind].radius * 1.7
      this.tweens.add({
        targets: shard,
        x: b.x + Math.cos(angle) * reach,
        y: b.y + Math.sin(angle) * reach,
        alpha: 0,
        duration: heavy ? 450 : 320,
        ease: 'Quad.easeOut',
        onComplete: () => shard.destroy(),
      })
    }
  }

  private drawTrail(path: readonly Point[]) {
    const points = path.filter((_, i) => i % TRAIL_EVERY === 0 || i === path.length - 1)
    this.trail.clear().lineStyle(2.5, YARN, 0.5)
    this.trail.strokePoints(points as Phaser.Math.Vector2[])
  }

  private drawRoom() {
    const g = this.add.graphics()
    g.fillStyle(0xf7e3c4).fillRect(0, 0, WORLD.width, WORLD.height)
    g.fillStyle(0xf2d9b3)
    for (let x = 0; x < WORLD.width; x += 80) g.fillRect(x, 0, 40, WORLD.height)
    g.fillStyle(0xb98556).fillRect(0, 510, WORLD.width, 30)
    g.fillStyle(0xa06f43).fillRect(0, 510, WORLD.width, 5)
    for (const s of SHELVES) {
      g.fillStyle(0xd0a377).fillRect(s.x, s.y, s.width, 9)
      g.fillStyle(0xb98556).fillRect(s.x, s.y + 7, s.width, 3)
      g.fillStyle(0xc4956a)
      for (const x of [s.x + 24, s.x + s.width - 24]) g.fillTriangle(x - 5, s.y + 10, x + 5, s.y + 10, x, s.y + 24)
    }
  }

  private drawBreakable(b: Breakable, index: number): Graphics {
    const g = this.add.graphics({ x: b.x, y: b.y })
    const color = colorOf(b.kind, index)
    if (b.kind === 'mug') {
      g.lineStyle(4, color).strokeCircle(13, 1, 7)
      g.fillStyle(color).fillRoundedRect(-14, -15, 26, 33, { tl: 2, tr: 2, bl: 7, br: 7 })
      g.fillStyle(0xffffff, 0.45).fillRect(-10, -9, 4, 18)
      g.fillStyle(0x3a2417).fillEllipse(-1, -15, 26, 7)
    } else {
      g.fillStyle(color).fillEllipse(0, 4, 48, 40)
      g.fillRect(-9, -24, 18, 14)
      g.fillRoundedRect(-14, -27, 28, 7, 3)
      g.fillRect(-14, 19, 28, 6)
      g.lineStyle(4, 0xf3c14b).lineBetween(-22, 0, 22, 0).lineBetween(-22, 9, 22, 9)
      g.fillStyle(0xffffff, 0.35).fillEllipse(-12, -5, 8, 8)
    }
    return g
  }

  private drawCushions() {
    for (const c of LEVEL.cushions) {
      const g = this.add.graphics()
      const line = (width: number, color: number) => {
        g.lineStyle(width, color).lineBetween(c.x1, c.y1, c.x2, c.y2)
        g.fillStyle(color).fillCircle(c.x1, c.y1, width / 2).fillCircle(c.x2, c.y2, width / 2)
      }
      line(CUSHION_RADIUS * 2, 0xc93f6e)
      line(CUSHION_RADIUS * 2 - 6, 0xf27ba0)
      for (const t of [0.15, 0.5, 0.85]) {
        g.fillStyle(0xc93f6e).fillCircle(c.x1 + (c.x2 - c.x1) * t, c.y1 + (c.y2 - c.y1) * t, 3)
      }
    }
  }

  /** The leaning cat, its arm, and the yarn ball while the paw still holds it. */
  private drawArm() {
    const { shoulder, elbow, hand } = joints(this.thrower.pose)
    this.cat.setAngle(this.thrower.pose.lean)

    const g = this.armArt.clear()
    const limb = (grow: number, color: number) => {
      g.fillStyle(color)
      g.lineStyle(17 + grow, color).lineBetween(shoulder.x, shoulder.y, elbow.x, elbow.y)
      g.fillCircle(elbow.x, elbow.y, (17 + grow) / 2)
      g.lineStyle(14 + grow, color).lineBetween(elbow.x, elbow.y, hand.x, hand.y)
      g.fillCircle(shoulder.x, shoulder.y, (19 + grow) / 2)
    }
    limb(4, FUR_DARK)
    limb(0, FUR)
    g.fillStyle(FUR_DARK).fillCircle(hand.x, hand.y, 12)
    g.fillStyle(FUR_LIGHT).fillCircle(hand.x, hand.y, 10)

    const { status, flight } = this.round
    if (status === 'ready' || this.thrower.holding) this.ball.setPosition(hand.x, hand.y).setRotation(0)
    this.ball.setVisible(status === 'ready' || flight !== null)
  }

  private drawCat() {
    const g = this.make.graphics({ x: FACE.x - FEET.x, y: FACE.y - FEET.y }, false)
    this.cat = this.add.container(FEET.x, FEET.y, g)
    // The left arm, on the far side.
    g.lineStyle(14, FUR_DARK).lineBetween(16, 46, 32, 72)
    g.fillStyle(FUR_DARK).fillCircle(32, 72, 8)
    g.lineStyle(11, FUR).beginPath().arc(-38, 74, 24, 1.2, 4.4).strokePath()
    g.fillStyle(FUR).fillEllipse(-6, 72, 66, 92)
    g.fillStyle(FUR_LIGHT).fillEllipse(8, 84, 32, 58)
    g.fillStyle(FUR).fillEllipse(-14, 114, 34, 16).fillEllipse(18, 114, 28, 14)
    g.fillTriangle(-28, -12, -22, -46, -2, -24).fillTriangle(8, -26, 24, -46, 28, -12)
    g.fillStyle(0xffb7a8).fillTriangle(-22, -18, -19, -36, -8, -24).fillTriangle(12, -25, 21, -36, 23, -18)
    g.fillStyle(FUR).fillEllipse(0, 0, FACE.rx * 2, FACE.ry * 2)
    g.fillStyle(FUR_DARK).fillTriangle(-6, -26, 2, -26, -2, -12).fillTriangle(6, -26, 14, -25, 9, -13)
    g.fillStyle(0xffffff).fillEllipse(-6, -5, 14, 15).fillEllipse(15, -5, 14, 15)
    g.fillStyle(0x222222).fillEllipse(-3, -5, 6, 12).fillEllipse(18, -5, 6, 12)
    g.fillStyle(FUR_LIGHT).fillEllipse(15, 11, 28, 18)
    g.fillStyle(0xd9566b).fillTriangle(13, 3, 21, 3, 17, 8)
    g.lineStyle(2, 0x5a1f2b).beginPath().arc(17, 8, 7, 0.4, 2.7).strokePath()
  }
}

/** A ball of yarn: two layers of thread, wound across each other. */
function drawYarn(g: Graphics) {
  g.fillStyle(YARN_DARK).fillCircle(0, 0, BALL_RADIUS + 0.5)
  g.fillStyle(YARN).fillCircle(0, 0, BALL_RADIUS - 1)
  // Each thread is the part of a bigger circle that falls inside the ball.
  const thread = (x: number, y: number, radius: number, color: number) => {
    const points: Point[] = []
    const away = Math.atan2(y, x) // start outside the ball, so each thread is one unbroken line
    for (let a = away; a < away + Math.PI * 2; a += 0.04) {
      const p = { x: x + Math.cos(a) * radius, y: y + Math.sin(a) * radius }
      if (p.x * p.x + p.y * p.y < (BALL_RADIUS - 1.5) ** 2) points.push(p)
    }
    g.lineStyle(1.5, color).strokePoints(points as Phaser.Math.Vector2[])
  }
  for (const radius of [11, 14.5, 18]) thread(12, 12, radius, YARN_DARK)
  for (const radius of [8, 11.5, 15]) thread(-13, 5, radius, YARN_LIGHT)
}

function colorOf(kind: Kind, index: number): number {
  return kind === 'vase' ? VASE_COLOR : MUG_COLORS[index % MUG_COLORS.length]!
}

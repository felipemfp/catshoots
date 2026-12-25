import { aimFromDrag, type Level } from '../src/physics'
import { Round } from '../src/round'

export type Drag = readonly [dx: number, dy: number]

/** Plays one shot to its end. */
export function fire(round: Round, [dx, dy]: Drag) {
  const aim = aimFromDrag(dx, dy)
  if (aim) round.shoot(aim)
  while (round.flight) round.advance(1000)
}

/** The same round, to try a shot on without spending it. */
export function copy(round: Round): Round {
  const c = new Round(round.level)
  round.broken.forEach((i) => c.broken.add(i))
  c.yarnBalls = round.yarnBalls
  c.thrown = round.thrown
  c.lost = round.lost
  c.score = round.score
  return c
}

/** Share of games won by a player who picks the best of 4 imagined shots, then misses it by about 10px. */
export function casualWinRate(level: Level, games: number): number {
  let seed = 1
  const random = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32
  const miss = () => 10 * Math.sqrt(-2 * Math.log(random() + 1e-12)) * Math.cos(2 * Math.PI * random())
  let won = 0
  for (let g = 0; g < games; g++) {
    const round = new Round(level)
    while (round.status === 'ready') {
      let best = { worth: -Infinity, dx: 0, dy: 0 }
      for (let k = 0; k < 4; k++) {
        const angle = ((-5 + random() * 70) * Math.PI) / 180
        const length = 90 + random() * 70
        const dx = -Math.cos(angle) * length
        const dy = Math.sin(angle) * length
        const imagined = copy(round)
        fire(imagined, [dx, dy])
        // A yarn ball is worth about as much as the two or three objects it would break.
        const worth = imagined.score + 2.5 * imagined.yarnBalls
        if (worth > best.worth) best = { worth, dx, dy }
      }
      fire(round, [best.dx + miss(), best.dy + miss()])
    }
    if (round.status === 'won') won++
  }
  return won / games
}

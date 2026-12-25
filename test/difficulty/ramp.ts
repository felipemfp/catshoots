import { expect, it } from 'vitest'
import { LEVELS } from '../../src/levels'
import { casualWinRate } from '../player'

// The first version of the game could be won by a perfect player but not by a person,
// so each level is held near a share of wins for a simulated casual player.

/** How often that player should win each level, first to last. */
const RAMP = [0.9, 0.81, 0.77, 0.69, 0.6, 0.58, 0.53, 0.47, 0.42, 0.32]

/** Split over three files, which run side by side, because this is the slowest test. */
export function checkDifficulty(first: number, last: number) {
  it.each(LEVELS.map((level, i) => ({ level, i, name: level.name })).slice(first - 1, last))(
    '$name is about as hard as its place in the order',
    ({ level, i }) => expect(Math.abs(casualWinRate(level, 150) - RAMP[i]!)).toBeLessThan(0.1),
    30_000, // well under a second normally, longer on a busy machine
  )
}

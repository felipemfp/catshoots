import { describe, expect, it } from 'vitest'
import { Progress } from '../src/progress'
import { Session } from '../src/session'

// Ways this can fail:
//  - a win isn't recorded, or goes to the wrong level
//  - one result is counted twice, or the next one not at all
//  - Next skips a level, or runs past the last
//  - tries count every throw instead of every try

const setup = (count = 3) => {
  const progress = new Progress(count, { getItem: () => null, setItem: () => {} })
  return { progress, session: new Session(progress, count) }
}
const won = (stars: number) => ({ status: 'won' as const, stars })
const lost = { status: 'lost' as const, stars: 0 }

describe('session', () => {
  it('records a win for the level being played, and opens the next', () => {
    const { progress, session } = setup()
    expect(session.finish(won(2))).toBe(true)
    expect([progress.stars(0), progress.stars(1), progress.isOpen(1)]).toEqual([2, 0, true])
    session.begin(session.after)
    expect(session.current).toBe(1)
    session.finish(won(3))
    expect([progress.stars(0), progress.stars(1)]).toEqual([2, 3])
  })
  it('counts one result once, then counts the next round', () => {
    const { progress, session } = setup()
    expect(session.finish(lost)).toBe(true)
    expect(session.finish(lost)).toBe(false)
    session.begin(0)
    expect(session.finish(won(1))).toBe(true)
    expect(progress.stars(0)).toBe(1)
  })
  it('records nothing for a loss or an unfinished round', () => {
    const { progress, session } = setup()
    expect(session.finish({ status: 'flying', stars: 0 })).toBe(false)
    expect(session.finish({ status: 'ready', stars: 0 })).toBe(false)
    session.finish(lost)
    expect(progress.totalStars).toBe(0)
  })
  it('counts one try per round, from its first throw', () => {
    const { progress, session } = setup()
    expect(session.hasThrown).toBe(false)
    session.countThrow(); session.countThrow()
    expect([progress.tries(0), session.hasThrown]).toEqual([1, true])
    session.begin(0)
    expect(session.hasThrown).toBe(false)
    session.countThrow()
    expect(progress.tries(0)).toBe(2)
  })
  it('has nothing after the last level', () => {
    const { session } = setup()
    session.begin(2)
    expect(session.isLast).toBe(true)
    expect(session.after).toBe(2)
  })
  it('starts at the first level not cleared', () => {
    const { progress } = setup()
    progress.clear(0, 1)
    expect(new Session(progress, 3).current).toBe(1)
  })
})

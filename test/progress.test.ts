import { describe, expect, it } from 'vitest'
import { Progress } from '../src/progress'

// Ways this can fail:
//  - clearing a level doesn't open the next, or opens too many
//  - a worse replay wipes out better stars
//  - progress is lost on reload
//  - broken, old or blocked storage stops the game from starting

function memory(initial: Record<string, string> = {}) {
  const data = { ...initial }
  return {
    data,
    getItem: (k: string) => data[k] ?? null,
    setItem: (k: string, v: string) => { data[k] = v },
  }
}
const KEY = 'knock-it-off:progress'

describe('progress', () => {
  it('starts with only the first level open', () => {
    const p = new Progress(10, memory())
    expect([p.isOpen(0), p.isOpen(1)]).toEqual([true, false])
    expect(p.next).toBe(0)
  })
  it('opens one more level per clear, in order', () => {
    const p = new Progress(10, memory())
    p.clear(0, 1)
    expect([p.isOpen(1), p.isOpen(2)]).toEqual([true, false])
    p.clear(0, 3)
    expect(p.isOpen(2)).toBe(false)
    expect(p.next).toBe(1)
  })
  it('keeps the best stars', () => {
    const p = new Progress(10, memory())
    p.clear(0, 3); p.clear(0, 1)
    expect(p.stars(0)).toBe(3)
    p.clear(1, 1); p.clear(1, 2)
    expect(p.stars(1)).toBe(2)
    expect(p.totalStars).toBe(5)
  })
  it('survives a reload', () => {
    const storage = memory()
    const p = new Progress(10, storage)
    p.clear(0, 2); p.countTry(1); p.countTry(1)
    const again = new Progress(10, storage)
    expect([again.stars(0), again.isOpen(1), again.tries(1)]).toEqual([2, true, 2])
  })
  it('stays on the last level once everything is cleared', () => {
    const p = new Progress(2, memory())
    p.clear(0, 1); p.clear(1, 1)
    expect(p.finished).toBe(true)
    expect(p.next).toBe(1)
  })
  it('starts fresh from storage it cannot use', () => {
    for (const bad of ['{', 'null', '[]', '7', '{"stars":4}', '{"stars":["x",-1,99,null,1.5],"tries":[-3,"y"]}']) {
      const p = new Progress(10, memory({ [KEY]: bad }))
      expect(p.next, bad).toBe(0)
      expect(p.totalStars, bad).toBe(0)
      expect(p.tries(0), bad).toBe(0)
    }
  })
  it('works for the visit when storage is blocked', () => {
    const blocked = {
      getItem: () => { throw new Error('blocked') },
      setItem: () => { throw new Error('blocked') },
    }
    const p = new Progress(10, blocked)
    p.clear(0, 2)
    expect(p.isOpen(1)).toBe(true)
  })
})

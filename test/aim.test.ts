import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { listenForAim } from '../src/aim'

// Ways this can fail:
//  - leaving the page or pressing Esc mid-drag still throws
//  - a second finger moves or ends the first one's drag
//  - pressing a button or the level picker starts a drag

class FakeElement { constructor(readonly inside: string[] = []) {} closest(q: string) { return this.inside.some((t) => q.includes(t)) ? this : null } }
let page: EventTarget
const send = (type: string, over: object = {}) => page.dispatchEvent(Object.assign(new Event(type), {
  pointerId: 1, isPrimary: true, button: 0, clientX: 0, clientY: 0, ...over,
}))
const down = (...inside: string[]) => {
  const e = Object.assign(new Event('pointerdown'), { pointerId: 1, isPrimary: true, button: 0, clientX: 0, clientY: 0 })
  Object.defineProperty(e, 'target', { value: new FakeElement(inside) })
  page.dispatchEvent(e)
}
const on = { onAim: vi.fn(), onRelease: vi.fn(), onCancel: vi.fn() }
let cancel: () => void

beforeEach(() => {
  page = new EventTarget()
  vi.stubGlobal('window', page)
  vi.stubGlobal('Element', FakeElement)
  vi.stubGlobal('document', { documentElement: { setPointerCapture() {} } })
  vi.clearAllMocks()
  cancel = listenForAim(on)
})
afterEach(() => vi.unstubAllGlobals())

describe('aiming by drag', () => {
  it('reports the drag, then the release', () => {
    down(); send('pointermove', { clientX: -30, clientY: 40 }); send('pointerup', { clientX: -60, clientY: 80 })
    expect(on.onAim).toHaveBeenCalledWith(-30, 40)
    expect(on.onRelease).toHaveBeenCalledExactlyOnceWith(-60, 80)
  })
  it.each([
    ['leaving the page', () => send('blur')],
    ['Escape', () => send('keydown', { key: 'Escape' })],
    ['the system taking over the touch', () => send('pointercancel')],
    ['the game itself', () => cancel()],
  ])('drops the drag on %s', (_, stop) => {
    down(); stop(); send('pointerup', { clientX: -60 })
    expect(on.onCancel).toHaveBeenCalledOnce()
    expect(on.onRelease).not.toHaveBeenCalled()
  })
  it('follows only the first finger', () => {
    down(); send('pointermove', { pointerId: 2, clientX: 99 }); send('pointerup', { pointerId: 2 })
    expect(on.onAim).not.toHaveBeenCalled()
    expect(on.onRelease).not.toHaveBeenCalled()
  })
  it.each(['button', 'dialog'])('ignores a press on a %s', (tag) => {
    down(tag); send('pointerup', { clientX: -60 })
    expect(on.onRelease).not.toHaveBeenCalled()
  })
})

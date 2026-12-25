import { KINDS, type Breakable, type Kind, type Level } from './physics'

export interface Shelf { x: number; y: number; width: number }

/** Shelves are background art. They never block a shot. */
export const SHELVES: readonly Shelf[] = [
  { x: 300, y: 470, width: 230 },
  { x: 400, y: 320, width: 280 },
  { x: 330, y: 150, width: 170 },
  { x: 610, y: 175, width: 250 },
  { x: 700, y: 460, width: 160 },
]

const on = (shelf: number, items: [Kind, number][]): Breakable[] =>
  items.map(([kind, x]) => ({ kind, x, y: SHELVES[shelf]!.y - KINDS[kind].radius }))

export const LEVEL: Level = {
  start: { x: 132, y: 398 },
  yarnBalls: 6,
  goal: 12,
  breakables: [
    ...on(0, [['mug', 325], ['mug', 373], ['vase', 425], ['mug', 485]]),
    ...on(1, [['mug', 425], ['mug', 473], ['vase', 527], ['mug', 590], ['mug', 650]]),
    ...on(2, [['mug', 355], ['mug', 415], ['mug', 475]]),
    ...on(3, [['vase', 640], ['mug', 695], ['mug', 755], ['vase', 825]]),
    ...on(4, [['mug', 725], ['mug', 780], ['mug', 835]]),
  ],
  cushions: [
    { x1: 905, y1: 230, x2: 925, y2: 330 },
    { x1: 600, y1: 400, x2: 655, y2: 420 },
  ],
}

/** Drags that clear the level. A test plays them, so the level stays winnable. */
export const SOLUTION: [number, number][] = [[-88, 112], [-156, 76], [-160, 116]]

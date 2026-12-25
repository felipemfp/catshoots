import { KINDS, type Breakable, type Cushion, type Kind, type Level, type Point } from './physics'

export interface Shelf { x: number; y: number; width: number }
export interface GameLevel extends Level {
  name: string
  /** Shelves are background art. They never block a shot. */
  shelves: readonly Shelf[]
  /** Drags that earn three stars. A test plays them, so three stars stay possible. */
  solution: readonly [number, number][]
}

/** Where every shot starts: the cat never moves. */
export const START: Point = { x: 132, y: 398 }

type Item = [kind: Kind | 'covered', x: number]
interface Plan {
  name: string
  yarnBalls: number
  goal: number
  stars: [number, number]
  /** Left edge, top and width of each shelf, then what stands on it. */
  shelves: [x: number, y: number, width: number, items: Item[]][]
  cushions?: Cushion[]
  solution: [number, number][]
}

/** A covered vase is two objects: the dome, and the vase inside it. */
function place(shelfY: number, [kind, x]: Item): Breakable[] {
  if (kind !== 'covered') return [{ kind, x, y: shelfY - KINDS[kind].radius }]
  return [{ kind: 'vase', x, y: shelfY - KINDS.vase.radius }, { kind: 'dome', x, y: shelfY - KINDS.dome.radius + 4 }]
}

const build = ({ shelves, cushions = [], ...rest }: Plan): GameLevel => ({
  ...rest,
  start: START,
  cushions,
  shelves: shelves.map(([x, y, width]) => ({ x, y, width })),
  breakables: shelves.flatMap(([, y, , items]) => items.flatMap((item) => place(y, item))),
})

export const LEVELS: readonly GameLevel[] = ([
  {
    name: 'Mug Shot', yarnBalls: 6, goal: 7, stars: [2, 3],
    shelves: [
      [410, 430, 290, [['mug', 440], ['mug', 495], ['mug', 550], ['mug', 605], ['mug', 660]]],
      [520, 270, 270, [['mug', 550], ['mug', 605], ['mug', 660], ['mug', 715], ['mug', 760]]],
      [300, 200, 160, [['mug', 330], ['mug', 380], ['mug', 430]]],
    ],
    solution: [[-64, 92], [-160, 16]],
  },
  {
    name: 'Fragile', yarnBalls: 5, goal: 7, stars: [2, 3],
    shelves: [
      [360, 440, 250, [['mug', 390], ['vase', 445], ['mug', 505], ['mug', 570]]],
      [560, 330, 260, [['mug', 590], ['mug', 645], ['vase', 705], ['mug', 780]]],
      [320, 210, 250, [['vase', 355], ['mug', 415], ['mug', 470], ['mug', 535]]],
    ],
    solution: [[-92, 100], [-160, 12]],
  },
  {
    name: 'Soft Landing', yarnBalls: 7, goal: 12, stars: [3, 4],
    shelves: [
      [300, 470, 230, [['mug', 325], ['mug', 373], ['vase', 425], ['mug', 485]]],
      [400, 320, 280, [['mug', 425], ['mug', 473], ['vase', 527], ['mug', 590], ['mug', 650]]],
      [330, 150, 170, [['mug', 355], ['mug', 415], ['mug', 475]]],
      [610, 175, 250, [['vase', 640], ['mug', 695], ['mug', 755], ['vase', 825]]],
      [700, 460, 160, [['mug', 725], ['mug', 780], ['mug', 835]]],
    ],
    cushions: [{ x1: 905, y1: 230, x2: 925, y2: 330 }, { x1: 600, y1: 400, x2: 655, y2: 420 }],
    solution: [[-104, 68], [-76, 108]],
  },
  {
    name: 'Shaken Soda', yarnBalls: 5, goal: 11, stars: [3, 4],
    shelves: [
      [330, 440, 250, [['mug', 360], ['mug', 410], ['can', 455], ['mug', 500], ['mug', 550]]],
      [620, 420, 230, [['vase', 655], ['can', 710], ['vase', 765], ['mug', 825]]],
      [420, 250, 250, [['mug', 450], ['vase', 505], ['can', 560], ['mug', 605], ['mug', 645]]],
      [720, 230, 170, [['mug', 750], ['can', 800], ['mug', 850]]],
    ],
    solution: [[-76, 88], [-160, 8]],
  },
  {
    name: 'Treat Yourself', yarnBalls: 5, goal: 11, stars: [3, 4],
    shelves: [
      [310, 470, 210, [['mug', 340], ['mug', 395], ['vase', 455]]],
      [560, 450, 240, [['mug', 590], ['can', 640], ['mug', 690], ['jar', 765]]],
      [380, 310, 220, [['vase', 415], ['mug', 475], ['mug', 530], ['mug', 575]]],
      [690, 270, 210, [['vase', 725], ['mug', 785], ['jar', 860]]],
      [420, 140, 200, [['mug', 450], ['mug', 505], ['mug', 560]]],
    ],
    cushions: [{ x1: 925, y1: 330, x2: 925, y2: 420 }],
    solution: [[-100, 64], [-84, 108]],
  },
  {
    name: "Shh, They're Asleep", yarnBalls: 7, goal: 10, stars: [3, 5],
    shelves: [
      [320, 450, 250, [['mug', 350], ['mug', 405], ['clock', 465], ['mug', 530]]],
      [620, 430, 250, [['mug', 650], ['vase', 710], ['clock', 775], ['mug', 835]]],
      [400, 290, 230, [['vase', 435], ['mug', 495], ['can', 545], ['mug', 595]]],
      [680, 240, 220, [['clock', 710], ['mug', 765], ['mug', 815], ['mug', 865]]],
      [330, 150, 180, [['mug', 360], ['mug', 415], ['jar', 475]]],
    ],
    solution: [[-92, 72], [-80, 112]],
  },
  {
    name: 'Under Glass', yarnBalls: 6, goal: 9, stars: [3, 4],
    shelves: [
      [310, 460, 240, [['mug', 340], ['covered', 415], ['mug', 490]]],
      [610, 450, 250, [['mug', 640], ['mug', 690], ['covered', 770]]],
      [390, 300, 240, [['mug', 420], ['can', 470], ['covered', 545]]],
      [690, 270, 210, [['vase', 725], ['mug', 785], ['mug', 840]]],
      [330, 140, 200, [['mug', 360], ['jar', 420], ['mug', 480]]],
    ],
    solution: [[-80, 68], [-68, 108]],
  },
  {
    name: 'Chain Reaction', yarnBalls: 6, goal: 15, stars: [3, 4],
    shelves: [
      [300, 470, 290, [['mug', 330], ['can', 385], ['can', 450], ['vase', 510], ['mug', 565]]],
      [610, 460, 260, [['covered', 660], ['can', 740], ['mug', 790], ['mug', 840]]],
      [390, 330, 260, [['mug', 420], ['mug', 470], ['can', 520], ['clock', 620]]],
      [690, 300, 220, [['can', 720], ['can', 785], ['can', 850]]],
      [340, 180, 200, [['mug', 370], ['vase', 430], ['mug', 495]]],
      [610, 160, 220, [['mug', 640], ['can', 695], ['vase', 750], ['clock', 805]]],
    ],
    solution: [[-40, 148], [-28, 116]],
  },
  {
    name: 'Bank Shot', yarnBalls: 6, goal: 11, stars: [3, 4],
    shelves: [
      [300, 480, 200, [['clock', 330], ['mug', 395], ['mug', 455]]],
      [570, 470, 230, [['mug', 600], ['covered', 675], ['mug', 755]]],
      [370, 330, 210, [['vase', 405], ['mug', 465], ['clock', 535]]],
      [660, 320, 200, [['mug', 690], ['can', 740], ['vase', 800]]],
      [320, 170, 220, [['mug', 350], ['mug', 405], ['can', 455], ['jar', 505]]],
      [630, 160, 210, [['clock', 660], ['mug', 720], ['mug', 770], ['mug', 815]]],
    ],
    cushions: [{ x1: 925, y1: 180, x2: 905, y2: 300 }, { x1: 540, y1: 390, x2: 610, y2: 375 }],
    solution: [[-92, 112], [-36, 124]],
  },
  {
    name: 'The China Cabinet', yarnBalls: 5, goal: 10, stars: [3, 4],
    shelves: [
      [290, 480, 250, [['mug', 320], ['vase', 380], ['can', 440], ['clock', 505]]],
      [600, 480, 280, [['covered', 650], ['can', 725], ['vase', 785], ['clock', 850]]],
      [360, 340, 230, [['mug', 390], ['covered', 465], ['can', 540]]],
      [660, 330, 220, [['jar', 690], ['vase', 750], ['clock', 830]]],
      [320, 180, 220, [['clock', 350], ['mug', 410], ['can', 460], ['mug', 510]]],
      [610, 170, 230, [['vase', 645], ['mug', 705], ['mug', 755], ['mug', 805]]],
    ],
    cushions: [{ x1: 925, y1: 190, x2: 925, y2: 290 }],
    solution: [[-120, 108], [-104, 44]],
  },
] satisfies Plan[]).map(build)

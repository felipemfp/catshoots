import Phaser from 'phaser'
import { listenForAim } from './aim'
import { LEVELS } from './levels'
import { aimFromDrag, WORLD } from './physics'
import { Progress } from './progress'
import { GameScene, RESOLUTION } from './scene'
import { Session } from './session'
import { Speaker } from './sound'

const el = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T
const picker = el<HTMLDialogElement>('picker')
const scene = new GameScene()
const speaker = new Speaker()
const progress = new Progress(LEVELS.length, storage())

const session = new Session(progress, LEVELS.length)

/** Even reading `localStorage` throws when a browser blocks it. */
function storage(): Pick<Storage, 'getItem' | 'setItem'> {
  try {
    return localStorage
  } catch {
    return { getItem: () => null, setItem: () => {} }
  }
}

const plural = (n: number, thing: string) => `${n} ${thing}${n === 1 ? '' : 's'}`

function showStars(into: HTMLElement, earned: number) {
  into.replaceChildren(...[1, 2, 3].map((n) => {
    const star = document.createElement('span')
    star.className = n <= earned ? 'star' : 'star off'
    star.textContent = '★'
    return star
  }))
}

function messageFor(): string {
  const { status, score, used, thrown, lost, stars, level } = scene.round
  if (status === 'won') {
    if (session.isLast) return `You knocked it all off! ${progress.totalStars} of ${LEVELS.length * 3} stars`
    // Stars count both, so the number shown has to as well.
    const cleared = lost
      ? `Cleared! ${used} yarn balls used: ${thrown} thrown, ${lost} lost to clocks.`
      : `Cleared with ${plural(thrown, 'yarn ball')}!`
    return stars === 3 ? cleared : `${cleared} Use ${level.stars[stars === 2 ? 0 : 1]} for ${plural(stars + 1, 'star')}`
  }
  if (status === 'lost') {
    const left = level.goal - score
    return left <= 3 ? `So close! Just ${left} more to break` : `${left} more to break. Try again?`
  }
  if (session.hasThrown) return ''
  if (session.current === 0 && progress.stars(0) === 0) return 'Drag back anywhere, then let go'
  return LEVELS[session.current]!.name
}

function render() {
  const { yarnBalls, score, status, level, stars } = scene.round
  const won = status === 'won'
  const ended = won || status === 'lost'
  if (session.finish(scene.round)) {
    speaker.play(won ? 'win' : 'lose')
    if (picker.open) renderPicker() // the win may have just unlocked a level on show
  }
  el('level').textContent = LEVELS[session.current]!.name
  el('pick').textContent = `Level ${session.current + 1}`
  el('yarn').textContent = String(yarnBalls)
  el('broken').textContent = `${score}/${level.goal}`
  const message = messageFor()
  el('card').classList.toggle('name-only', message === LEVELS[session.current]!.name)
  if (el('message').textContent !== message) el('message').textContent = message
  el('stars').hidden = !won
  el('stars').setAttribute('aria-label', `${stars} of 3 stars`)
  showStars(el('stars'), stars)
  el('actions').hidden = !ended
  el('next').hidden = !won
  el('next').textContent = session.isLast ? 'All levels' : 'Next level'
  el('again').textContent = won ? 'Play again' : 'Try again'
}

function renderSound() {
  // Drawn, because speaker emoji look different on every phone.
  const waves = speaker.muted ? '<path d="M15 9l6 6m0-6l-6 6"/>' : '<path d="M15 9a4 4 0 0 1 0 6m3-9a8 8 0 0 1 0 12"/>'
  el('sound').innerHTML = `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path fill="currentColor" d="M4 9.5v5h3.5l4.5 4v-13l-4.5 4z"/>${waves}</svg>`
  el('sound').setAttribute('aria-pressed', String(!speaker.muted))
}

function renderPicker() {
  el('total').textContent = `${progress.totalStars} of ${LEVELS.length * 3} stars`
  const hadFocus = el('levels').contains(document.activeElement)
  el('levels').replaceChildren(...LEVELS.map((level, i) => {
    const button = document.createElement('button')
    const open = progress.isOpen(i)
    button.value = String(i)
    button.disabled = !open
    button.setAttribute('aria-label', `Level ${i + 1}, ${level.name}, ${open ? `${progress.stars(i)} of 3 stars` : 'locked'}`)
    if (i === session.current) {
      button.setAttribute('aria-current', 'true')
      button.autofocus = true
    }
    const number = document.createElement('b')
    number.textContent = String(i + 1)
    const name = document.createElement('span')
    name.textContent = open ? level.name : 'Locked'
    const stars = document.createElement('span')
    if (open) showStars(stars, progress.stars(i))
    button.append(number, name, stars)
    const item = document.createElement('li')
    item.append(button)
    return item
  }))
  if (hadFocus) el('levels').querySelector<HTMLElement>('[aria-current]')?.focus()
}

scene.onChange = render
scene.onSound = (sound) => speaker.play(sound)

// Wired up once the scene exists, so an early tap can't reach a half-built game.
scene.onReady = () => {
  const cancelAim = listenForAim({
    onAim: (dx, dy) => scene.aim(aimFromDrag(dx, dy)),
    onRelease: (dx, dy) => {
      const v = aimFromDrag(dx, dy)
      if (!v || scene.round.status !== 'ready') return scene.aim(null)
      session.countThrow()
      scene.shoot(v)
    },
    onCancel: () => scene.aim(null),
  })

  function start(level: number) {
    cancelAim()
    session.begin(level)
    if (scene.round.level === LEVELS[level]) scene.retry()
    else scene.setUp(LEVELS[level]!)
  }
  const retry = () => start(session.current)
  function openPicker() {
    cancelAim()
    progress.catchUp() // another tab may have unlocked more
    renderPicker()
    picker.showModal()
  }

  el('retry').addEventListener('click', retry)
  // Browsers send no click for a second finger, such as a thumb while aiming.
  el('retry').addEventListener('pointerup', (e) => {
    if (!e.isPrimary) retry()
  })
  el('again').addEventListener('click', retry)
  el('next').addEventListener('click', () => {
    if (session.isLast) openPicker()
    else start(session.after)
  })
  el('sound').addEventListener('click', () => {
    speaker.toggle()
    renderSound()
  })
  el('pick').addEventListener('click', openPicker)
  picker.addEventListener('close', () => {
    const chosen = picker.returnValue
    picker.returnValue = '' // Esc sets no value, so an old one must not linger
    if (chosen !== '') start(Number(chosen))
  })
  if (!('closedBy' in HTMLDialogElement.prototype)) {
    // Safari doesn't close a dialog on a tap outside it.
    picker.addEventListener('pointerdown', (e) => {
      const box = picker.getBoundingClientRect()
      const inside = e.clientX >= box.left && e.clientX <= box.right && e.clientY >= box.top && e.clientY <= box.bottom
      if (!inside) picker.addEventListener('pointerup', () => picker.close(), { once: true })
    })
  }
  window.addEventListener('keydown', (e) => {
    if (e.key.toLowerCase() === 'r' && !picker.open && !e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey) retry()
  })

  renderSound()
  scene.setUp(LEVELS[session.current]!)
}

new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: WORLD.width * RESOLUTION,
  height: WORLD.height * RESOLUTION,
  backgroundColor: '#3b2f4a',
  banner: false,
  audio: { noAudio: true },
  input: { mouse: false, touch: false, keyboard: false },
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  scene,
})

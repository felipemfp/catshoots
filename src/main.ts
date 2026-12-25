import Phaser from 'phaser'
import { listenForAim } from './aim'
import { LEVEL } from './level'
import { aimFromDrag, WORLD } from './physics'
import { GameScene, RESOLUTION } from './scene'

const el = (id: string) => document.getElementById(id)!
const retryButton = el('retry')
const scene = new GameScene()

// How often friends retry is what this prototype has to answer, so count it.
const TRIES_KEY = 'knock-it-off:tries'
let tries = readTries() + 1
let hasShot = false

function readTries(): number {
  try {
    return Number(localStorage.getItem(TRIES_KEY)) || 0
  } catch {
    return 0 // storage blocked: count this visit only
  }
}
function countTry() {
  hasShot = true
  try {
    localStorage.setItem(TRIES_KEY, String(tries))
  } catch { /* storage blocked */ }
}

function messageFor(): string {
  const { status, broken, hairballs } = scene.round
  if (status === 'won') {
    const used = LEVEL.hairballs - hairballs
    return `Cleared in ${used} hairballs! Can you use fewer?`
  }
  if (status === 'lost') {
    const left = LEVEL.goal - broken.size
    return left <= 3 ? `So close! Just ${left} more to break` : `${left} more to break. Try again?`
  }
  return tries === 1 && !hasShot ? 'Drag back anywhere, then let go' : ''
}

function render() {
  const { hairballs, broken, status } = scene.round
  el('hairballs').textContent = String(hairballs)
  el('broken').textContent = `${broken.size}/${LEVEL.goal}`
  el('tries').textContent = String(tries)
  retryButton.textContent = status === 'won' || status === 'lost' ? 'Play again' : 'Retry'
  const message = messageFor()
  if (el('message').textContent !== message) el('message').textContent = message
}

scene.onChange = render

// Wired up once the scene exists, so an early tap can't reach a half-built game.
scene.onReady = () => {
  const cancelAim = listenForAim({
    onAim: (dx, dy) => scene.aim(aimFromDrag(dx, dy)),
    onRelease: (dx, dy) => {
      const v = aimFromDrag(dx, dy)
      if (!v || scene.round.status !== 'ready') return scene.aim(null)
      if (!hasShot) countTry()
      scene.shoot(v)
    },
    onCancel: () => scene.aim(null),
  })

  function retry() {
    cancelAim()
    if (hasShot) {
      tries++
      hasShot = false
    }
    scene.retry()
  }
  retryButton.addEventListener('click', retry)
  // Browsers send no click for a second finger, such as a thumb while aiming.
  retryButton.addEventListener('pointerup', (e) => {
    if (!e.isPrimary) retry()
  })
  window.addEventListener('keydown', (e) => {
    if (e.key.toLowerCase() === 'r' && !e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey) retry()
  })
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

// Every sound is made here, so there are no audio files to load. Heavier objects sound lower.

export type Sound = 'throw' | 'bounce' | 'mug' | 'vase' | 'can' | 'jar' | 'clock' | 'dome' | 'win' | 'lose'

interface Tone { hz: number; to?: number; at?: number; length: number; volume: number; wave?: OscillatorType }
interface Noise { filter: BiquadFilterType; hz: number; to?: number; at?: number; length: number; volume: number }

const RING = Array.from({ length: 8 }, (_, i): Tone => (
  { hz: i % 2 ? 1500 : 1900, at: i * 0.055, length: 0.07, volume: 0.13, wave: 'square' }))

const RECIPES: Record<Sound, { tones?: Tone[]; noises?: Noise[] }> = {
  throw: { noises: [{ filter: 'bandpass', hz: 500, to: 1500, length: 0.16, volume: 0.35 }] },
  bounce: { tones: [{ hz: 170, to: 330, length: 0.17, volume: 0.4, wave: 'triangle' }] },
  // Light things tink.
  mug: {
    tones: [{ hz: 2100, length: 0.18, volume: 0.2 }, { hz: 3350, length: 0.11, volume: 0.12 }],
    noises: [{ filter: 'highpass', hz: 3500, length: 0.06, volume: 0.22 }],
  },
  // Heavy things crunch.
  vase: {
    tones: [{ hz: 210, to: 90, length: 0.22, volume: 0.5, wave: 'triangle' }],
    noises: [{ filter: 'lowpass', hz: 1500, to: 400, length: 0.32, volume: 0.6 }],
  },
  can: {
    tones: [{ hz: 130, to: 42, length: 0.38, volume: 0.7 }],
    noises: [
      { filter: 'lowpass', hz: 2600, to: 180, length: 0.42, volume: 0.8 },
      { filter: 'highpass', hz: 4500, at: 0.08, length: 0.4, volume: 0.12 },
    ],
  },
  jar: {
    tones: [523, 659, 784, 1047].map((hz, i) => ({ hz, at: i * 0.06, length: 0.2, volume: 0.22, wave: 'triangle' })),
  },
  clock: { tones: RING },
  dome: {
    tones: [{ hz: 1250, length: 0.4, volume: 0.22 }, { hz: 2680, length: 0.28, volume: 0.13 }],
    noises: [{ filter: 'highpass', hz: 2200, length: 0.25, volume: 0.35 }],
  },
  win: {
    tones: [523, 659, 784, 1047, 1319].map((hz, i) => (
      { hz, at: i * 0.1, length: i === 4 ? 0.5 : 0.18, volume: 0.25, wave: 'triangle' })),
  },
  lose: {
    tones: [392, 330, 262].map((hz, i) => ({ hz, at: i * 0.16, length: 0.28, volume: 0.25, wave: 'triangle' })),
  },
}

/** Takes any audio context, so a check can render a sound without playing it. */
export function schedule(ctx: BaseAudioContext, out: AudioNode, sound: Sound) {
  const { tones = [], noises = [] } = RECIPES[sound]
  const fade = (at: number, length: number, volume: number) => {
    const gain = ctx.createGain()
    gain.gain.setValueAtTime(0.0001, at)
    gain.gain.exponentialRampToValueAtTime(volume, at + 0.004)
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length)
    gain.connect(out)
    return gain
  }
  for (const { hz, to = hz, at = 0, length, volume, wave = 'sine' } of tones) {
    const start = ctx.currentTime + at
    const tone = ctx.createOscillator()
    tone.type = wave
    tone.frequency.setValueAtTime(hz, start)
    tone.frequency.exponentialRampToValueAtTime(to, start + length)
    tone.connect(fade(start, length, volume))
    tone.start(start)
    tone.stop(start + length)
  }
  for (const { filter: type, hz, to = hz, at = 0, length, volume } of noises) {
    const start = ctx.currentTime + at
    const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * length), ctx.sampleRate)
    const samples = buffer.getChannelData(0)
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
    const noise = ctx.createBufferSource()
    noise.buffer = buffer
    const filter = ctx.createBiquadFilter()
    filter.type = type
    filter.frequency.setValueAtTime(hz, start)
    filter.frequency.exponentialRampToValueAtTime(to, start + length)
    noise.connect(filter).connect(fade(start, length, volume))
    noise.start(start)
  }
}

const KEY = 'knock-it-off:muted'

export class Speaker {
  muted: boolean
  private ctx: AudioContext | null = null
  private out: AudioNode | null = null

  constructor() {
    try {
      this.muted = localStorage.getItem(KEY) === 'yes'
    } catch {
      this.muted = false
    }
    // Browsers allow sound only after a tap or key press, and phones stop it again after a call.
    for (const type of ['pointerdown', 'pointerup', 'keydown']) {
      window.addEventListener(type, () => this.wake(), { capture: true })
    }
  }

  play(sound: Sound) {
    if (this.muted || !this.ctx || !this.out || this.ctx.state !== 'running') return
    schedule(this.ctx, this.out, sound)
  }

  toggle() {
    this.muted = !this.muted
    try {
      localStorage.setItem(KEY, this.muted ? 'yes' : 'no')
    } catch { /* storage blocked: lasts for this visit */ }
    this.wake()
  }

  private wake() {
    if (this.muted) return
    if (!this.ctx) {
      if (typeof AudioContext === 'undefined') return
      this.ctx = new AudioContext()
      const volume = this.ctx.createGain()
      volume.gain.value = 0.5
      // Evens out the peaks when a can breaks five things at once.
      this.out = volume
      volume.connect(this.ctx.createDynamicsCompressor()).connect(this.ctx.destination)
    }
    if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {})
  }
}

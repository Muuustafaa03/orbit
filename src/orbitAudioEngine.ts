/** Procedural Web Audio — no bundled samples. Levels follow UI sliders via gain nodes. */

let sharedCtx: AudioContext | null = null

export function getOrbitAudioContext(): AudioContext | null {
  if (typeof window === 'undefined')
    return null
  const Win = window as unknown as {
    AudioContext?: typeof AudioContext
    webkitAudioContext?: typeof AudioContext
  }
  const AC = Win.AudioContext || Win.webkitAudioContext
  if (!AC)
    return null
  if (!sharedCtx)
    sharedCtx = new AC({ latencyHint: 'interactive' })
  return sharedCtx
}

export async function resumeOrbitAudioContext(): Promise<AudioContext | null> {
  const c = getOrbitAudioContext()
  if (!c || c.state === 'closed')
    return null
  if (c.state === 'suspended')
    await c.resume()
  return c
}

export type OrbitMasterGains = {
  sfx: GainNode
  music: GainNode
}

/** Create sfx + music busses into destination (call once per context). */
export function createMasterGains(destination: AudioDestinationNode): OrbitMasterGains {
  const c = destination.context
  const sfx = c.createGain()
  const music = c.createGain()
  sfx.connect(destination)
  music.connect(destination)
  return { sfx, music }
}

function blipTone(
  out: GainNode,
  freq: number,
  dur: number,
  peak: number,
  type: OscillatorType,
) {
  const c = out.context as AudioContext
  const t0 = c.currentTime
  const osc = c.createOscillator()
  const g = c.createGain()
  osc.type = type
  osc.frequency.value = freq
  g.gain.setValueAtTime(0.0001, t0)
  g.gain.linearRampToValueAtTime(peak, t0 + 0.005)
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur)
  osc.connect(g)
  g.connect(out)
  osc.start(t0)
  osc.stop(t0 + dur + 0.03)
}

/**
 * Vacuum “seal” — pitch-up + gentler gravitational tail (gain −30%, longer decay).
 */
export function playVacuumShwoop(out: GainNode) {
  const c = out.context as AudioContext
  if (c.state !== 'running')
    return
  const t0 = c.currentTime
  const rise = 0.17
  const peak = 0.24 * 0.7

  const osc = c.createOscillator()
  osc.type = 'sawtooth'
  osc.frequency.setValueAtTime(85, t0)
  osc.frequency.exponentialRampToValueAtTime(1950, t0 + rise)

  const filt = c.createBiquadFilter()
  filt.type = 'lowpass'
  filt.Q.value = 0.65
  filt.frequency.setValueAtTime(820, t0)
  filt.frequency.exponentialRampToValueAtTime(9200, t0 + rise * 0.88)

  const g = c.createGain()
  g.gain.setValueAtTime(0.0001, t0)
  g.gain.linearRampToValueAtTime(peak, t0 + 0.016)
  g.gain.linearRampToValueAtTime(peak * 0.55, t0 + rise)
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + rise + 0.084)

  const outLow = c.createBiquadFilter()
  outLow.type = 'lowpass'
  outLow.frequency.value = 2000
  outLow.Q.value = 0.707

  osc.connect(filt)
  filt.connect(g)
  g.connect(outLow)
  outLow.connect(out)
  osc.start(t0)
  osc.stop(t0 + rise + 0.1)
}

export function playStatusChime(out: GainNode) {
  const peak = 0.12
  blipTone(out, 783.99, 0.1, peak, 'sine')
  blipTone(out, 1046.5, 0.12, peak * 0.65, 'sine')
}

/** Short burst of band-limited “air” for sparkle layer. */
function playNoiseSparkle(c: AudioContext, out: GainNode, t0: number, dur: number, peak: number) {
  const len = Math.ceil(c.sampleRate * dur)
  const buf = c.createBuffer(1, len, c.sampleRate)
  const data = buf.getChannelData(0)
  for (let i = 0; i < len; i++)
    data[i] = Math.random() * 2 - 1

  const src = c.createBufferSource()
  src.buffer = buf
  const bp = c.createBiquadFilter()
  bp.type = 'bandpass'
  bp.frequency.value = 5200
  bp.Q.value = 0.55
  const hp = c.createBiquadFilter()
  hp.type = 'highpass'
  hp.frequency.value = 1800
  const g = c.createGain()
  g.gain.setValueAtTime(0.0001, t0)
  g.gain.linearRampToValueAtTime(peak, t0 + 0.02)
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur)
  src.connect(bp)
  bp.connect(hp)
  hp.connect(g)
  g.connect(out)
  src.start(t0)
  src.stop(t0 + dur + 0.02)
}

/** Task absorb “light burst” — sample in `public/Shining SFX.mp3`. */
export const SHINING_ABSORB_PUBLIC_URL = encodeURI('/Shining SFX.mp3')

let shiningBufferPromise: Promise<AudioBuffer | null> | null = null

function loadShiningAbsorbBuffer(ctx: AudioContext): Promise<AudioBuffer | null> {
  if (!shiningBufferPromise) {
    shiningBufferPromise = fetch(SHINING_ABSORB_PUBLIC_URL)
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error('shining fetch'))))
      .then((ab) => ctx.decodeAudioData(ab.slice(0)))
      .catch(() => null)
  }
  return shiningBufferPromise
}

export function playTaskAbsorbShine(out: GainNode) {
  const c = out.context as AudioContext
  void loadShiningAbsorbBuffer(c).then((buf) => {
    if (!buf || c.state !== 'running')
      return
    const t0 = c.currentTime
    const src = c.createBufferSource()
    src.buffer = buf
    const g = c.createGain()
    g.gain.setValueAtTime(0.0001, t0)
    g.gain.linearRampToValueAtTime(0.72, t0 + 0.025)
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + Math.min(buf.duration, 2.4) + 0.04)
    src.connect(g)
    g.connect(out)
    src.start(t0)
    src.stop(t0 + Math.min(buf.duration, 2.5) + 0.05)
  })
}

export function playSupernovaBoom(out: GainNode) {
  const c = out.context as AudioContext
  const t0 = c.currentTime
  const peak = 0.42

  const sub = c.createOscillator()
  sub.type = 'sine'
  sub.frequency.setValueAtTime(40, t0)
  sub.frequency.exponentialRampToValueAtTime(28, t0 + 0.55)
  const sg = c.createGain()
  sg.gain.setValueAtTime(0.0001, t0)
  sg.gain.linearRampToValueAtTime(peak, t0 + 0.028)
  sg.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.85)
  sub.connect(sg)
  sg.connect(out)
  sub.start(t0)
  sub.stop(t0 + 0.88)

  const mid = c.createOscillator()
  mid.type = 'sine'
  mid.frequency.setValueAtTime(78, t0)
  mid.frequency.exponentialRampToValueAtTime(44, t0 + 0.4)
  const mg = c.createGain()
  mg.gain.setValueAtTime(0.0001, t0)
  mg.gain.linearRampToValueAtTime(peak * 0.55, t0 + 0.04)
  mg.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.72)
  mid.connect(mg)
  mg.connect(out)
  mid.start(t0)
  mid.stop(t0 + 0.78)

  playNoiseSparkle(c, out, t0, 0.62, peak * 0.22)
  playNoiseSparkle(c, out, t0 + 0.04, 0.45, peak * 0.14)
}

export type AmbientHandle = { stop: () => void }

/** Mario Galaxy-style map ambience — `public` MP3 (loop); gain reduced 40% at source. */
export const GALAXY_AMBIENT_PUBLIC_URL =
  encodeURI('/Super Mario Galaxy Soundtrack - File Select.mp3')

type GalaxyAmbientSingleton = {
  audio: HTMLAudioElement
  src: MediaElementAudioSourceNode
  trim: GainNode
  musicBus: GainNode | null
}

let galaxyAmbientSingleton: GalaxyAmbientSingleton | null = null

/**
 * One shared HTMLAudioElement + MediaElementSource for the galaxy loop.
 * Never pauses or tears down — reconnects `trim` if the music bus changes.
 */
export function ensureGalaxyAmbientOnBus(musicBus: GainNode) {
  const ctx = musicBus.context as AudioContext
  if (!galaxyAmbientSingleton) {
    const audio = document.createElement('audio')
    audio.src = GALAXY_AMBIENT_PUBLIC_URL
    audio.loop = true
    audio.preload = 'auto'
    try {
      const src = ctx.createMediaElementSource(audio)
      const trim = ctx.createGain()
      trim.gain.value = 0.6
      src.connect(trim)
      galaxyAmbientSingleton = { audio, src, trim, musicBus: null }
    }
    catch {
      audio.removeAttribute('src')
      audio.load()
      return
    }
  }
  const ga = galaxyAmbientSingleton
  if (ga.musicBus !== musicBus) {
    try {
      ga.trim.disconnect()
    }
    catch {
      /* noop */
    }
    ga.trim.connect(musicBus)
    ga.musicBus = musicBus
  }
  void ga.audio.play().catch(() => {})
}

/** Call after `AudioContext.resume()` so the loop keeps playing without resetting `currentTime`. */
export function nudgeGalaxyAmbientPlayback() {
  const a = galaxyAmbientSingleton?.audio
  if (a)
    void a.play().catch(() => {})
}

/**
 * @deprecated Prefer `ensureGalaxyAmbientOnBus`; `stop` is a no-op (persistent singleton).
 */
export function startAmbientDrone(out: GainNode): AmbientHandle {
  ensureGalaxyAmbientOnBus(out)
  return { stop: () => {} }
}

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import {
  createMasterGains,
  ensureGalaxyAmbientOnBus,
  getOrbitAudioContext,
  nudgeGalaxyAmbientPlayback,
  playVacuumShwoop,
  playStatusChime,
  playSupernovaBoom,
  playTaskAbsorbShine,
  resumeOrbitAudioContext,
  type OrbitMasterGains,
} from './orbitAudioEngine'

const LS_MUSIC = 'orbit-music-vol'
const LS_SFX = 'orbit-sfx-vol'

function readStoredVol(key: string, fallback: number): number {
  try {
    const v = Number(localStorage.getItem(key))
    return Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : fallback
  }
  catch {
    return fallback
  }
}

export type OrbitAudioContextValue = {
  musicVolume: number
  sfxVolume: number
  muteAll: boolean
  setMusicVolume: (v: number) => void
  setSfxVolume: (v: number) => void
  setMuteAll: (v: boolean) => void
  resumeAudio: () => Promise<AudioContext | null>
  playVacuumShwoop: () => void
  playStatusChime: () => void
  playSupernovaBoom: () => void
  playTaskAbsorbShine: () => void
  setConstellationAmbientActive: (on: boolean) => void
}

const OrbitAudioContext = createContext<OrbitAudioContextValue | null>(null)

export function OrbitAudioProvider({ children }: { children: ReactNode }) {
  const [musicVolume, setMusicVolumeState] = useState(() =>
    readStoredVol(LS_MUSIC, 0.68),
  )
  const [sfxVolume, setSfxVolumeState] = useState(() =>
    readStoredVol(LS_SFX, 0.68),
  )
  const [muteAll, setMuteAll] = useState(false)

  const gainsRef = useRef<OrbitMasterGains | null>(null)

  const applyBusGains = useCallback(() => {
    const g = gainsRef.current
    if (!g)
      return
    const sil = muteAll
    g.music.gain.value = sil ? 0 : musicVolume * 0.22
    g.sfx.gain.value = sil ? 0 : sfxVolume * 0.5
  }, [muteAll, musicVolume, sfxVolume])

  useEffect(() => {
    const c = getOrbitAudioContext()
    if (!c)
      return
    if (!gainsRef.current)
      gainsRef.current = createMasterGains(c.destination)
    applyBusGains()
    ensureGalaxyAmbientOnBus(gainsRef.current.music)
    void resumeOrbitAudioContext().then(() => {
      nudgeGalaxyAmbientPlayback()
    })
  }, [applyBusGains])

  useEffect(() => {
    try {
      localStorage.setItem(LS_MUSIC, String(musicVolume))
    }
    catch {
      /* ignore */
    }
  }, [musicVolume])

  useEffect(() => {
    try {
      localStorage.setItem(LS_SFX, String(sfxVolume))
    }
    catch {
      /* ignore */
    }
  }, [sfxVolume])

  const setMusicVolume = useCallback((v: number) => {
    setMusicVolumeState(Math.min(1, Math.max(0, v)))
  }, [])

  const setSfxVolume = useCallback((v: number) => {
    setSfxVolumeState(Math.min(1, Math.max(0, v)))
  }, [])

  const resumeAudio = useCallback(async () => {
    const ctx = await resumeOrbitAudioContext()
    nudgeGalaxyAmbientPlayback()
    return ctx
  }, [])

  const playVacuumShwoopSound = useCallback(() => {
    const gNode = gainsRef.current
    if (!gNode || muteAll || sfxVolume < 0.02)
      return
    const ctx = gNode.sfx.context as AudioContext
    if (ctx.state === 'running') {
      playVacuumShwoop(gNode.sfx)
      return
    }
    void resumeOrbitAudioContext().then(() => {
      const bus = gainsRef.current
      const c = bus?.sfx.context as AudioContext | undefined
      if (!bus || !c || c.state !== 'running')
        return
      playVacuumShwoop(bus.sfx)
    })
  }, [muteAll, sfxVolume])

  const playStatusChimeSound = useCallback(() => {
    const g = gainsRef.current
    if (!g || muteAll || sfxVolume < 0.02)
      return
    void resumeOrbitAudioContext().then(() => {
      playStatusChime(g.sfx)
    })
  }, [muteAll, sfxVolume])

  const playSupernovaBoomSound = useCallback(() => {
    const g = gainsRef.current
    if (!g || muteAll || sfxVolume < 0.03)
      return
    void resumeOrbitAudioContext().then(() => {
      playSupernovaBoom(g.sfx)
    })
  }, [muteAll, sfxVolume])

  const playTaskAbsorbShineSound = useCallback(() => {
    const gNode = gainsRef.current
    if (!gNode || muteAll || sfxVolume < 0.02)
      return
    const ctx = gNode.sfx.context as AudioContext
    if (ctx.state === 'running') {
      playTaskAbsorbShine(gNode.sfx)
      return
    }
    void resumeOrbitAudioContext().then(() => {
      const bus = gainsRef.current
      const c = bus?.sfx.context as AudioContext | undefined
      if (!bus || !c || c.state !== 'running')
        return
      playTaskAbsorbShine(bus.sfx)
    })
  }, [muteAll, sfxVolume])

  const setConstellationAmbientActive = useCallback((_on: boolean) => {
    const g = gainsRef.current
    if (g)
      ensureGalaxyAmbientOnBus(g.music)
  }, [])

  const value = useMemo<OrbitAudioContextValue>(
    () => ({
      musicVolume,
      sfxVolume,
      muteAll,
      setMusicVolume,
      setSfxVolume,
      setMuteAll,
      resumeAudio,
      playVacuumShwoop: playVacuumShwoopSound,
      playStatusChime: playStatusChimeSound,
      playSupernovaBoom: playSupernovaBoomSound,
      playTaskAbsorbShine: playTaskAbsorbShineSound,
      setConstellationAmbientActive,
    }),
    [
      musicVolume,
      sfxVolume,
      muteAll,
      setMusicVolume,
      setSfxVolume,
      setMuteAll,
      resumeAudio,
      playVacuumShwoopSound,
      playStatusChimeSound,
      playSupernovaBoomSound,
      playTaskAbsorbShineSound,
      setConstellationAmbientActive,
    ],
  )

  return (
    <OrbitAudioContext.Provider value={value}>
      {children}
    </OrbitAudioContext.Provider>
  )
}

export function useOrbitAudio(): OrbitAudioContextValue {
  const ctx = useContext(OrbitAudioContext)
  if (!ctx)
    throw new Error('useOrbitAudio must be used within OrbitAudioProvider')
  return ctx
}

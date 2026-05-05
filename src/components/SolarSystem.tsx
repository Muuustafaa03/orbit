import { motion, useReducedMotion } from 'framer-motion'
import { Megaphone } from 'lucide-react'
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import { flushSync } from 'react-dom'
import { MathUtils } from 'three'
import {
  CONSTELLATION_PLANET_INSET_PX,
  CONSTELLATION_SPOKE_FRAC,
  distanceForStatus,
  spokeAngleRadians,
  starCenterFromSun,
} from '../constellationLayout'
import { expDampScalar, SPOKE_ANGLE_DAMP_LAMBDA } from '../constellationMotion'
import {
  layoutPixelToWorld,
  worldPlaneXYToSpinLocalXY,
} from '../constellationWorld'
import {
  buildJointControlPointsWorld,
  strictNearestWorkflowStatus,
  sunPadForMaxSpoke,
  workflowStrictSnapRadiusWorld,
} from './constellation/jointedPath'
import { useOrbitAudio } from '../OrbitAudioContext'
import { consumeAutomaticEmptyOrbitCelebrationSuppress } from '../projectCompletionGuard'
import { STATUS_LABEL, type OrbitTask } from '../mockData'
import { pickCelestialHue } from '../celestialHue'
import { daysUntilDueCalendar, formatDuePhrase } from '../duePhrase'
import { useOrbit } from '../orbitContext'
import {
  ConstellationScene,
  type ConstellationSceneHandle,
} from './constellation/ConstellationScene'
import { GalacticStarfield } from './constellation/GalacticStarfield'
import { SunHubModal } from './SunHubModal'

function ConstellationGuidePanel({
  open,
  onClose,
}: {
  open: boolean
  onClose: () => void
}) {
  if (!open)
    return null

  return (
    <>
      <button
        type="button"
        className="constellation-guide-backdrop"
        aria-label="Close guide"
        onClick={onClose}
      />
      <div
        id="constellation-guide-panel"
        className="constellation-guide-panel"
        role="dialog"
        aria-labelledby="constellation-guide-title"
      >
        <div className="constellation-guide-header">
          <h2 id="constellation-guide-title" className="constellation-guide-title">
            Reading the constellation
          </h2>
          <button
            type="button"
            className="constellation-guide-close"
            onClick={onClose}
            aria-label="Close"
          >
            ×
          </button>
        </div>

        <div className="constellation-guide-section">
          <h3 className="constellation-guide-sub">Spoke colors · priority</h3>
          <div className="constellation-legend-row constellation-legend-row--compact">
            <span className="constellation-legend-swatches">
              <span
                className="constellation-mini-spoke constellation-mini-spoke--p0"
                title="P0"
              />
              <span className="constellation-mini-spoke constellation-mini-spoke--p1" title="P1" />
              <span className="constellation-mini-spoke constellation-mini-spoke--p2" title="P2" />
            </span>
            <span className="constellation-guide-copy">
              Cyan — P0 · Violet — P1 · Rose dashed — P2
            </span>
          </div>
        </div>

        <div className="constellation-guide-section">
          <h3 className="constellation-guide-sub">How tasks work</h3>
          <ul className="constellation-guide-list">
            <li>
              <strong>Sun</strong> = current project — <strong>click</strong> to edit details.
            </li>
            <li>
              <strong>Planets</strong> = your tasks — <strong>drag</strong> to change workflow status.
            </li>
            <li>
              <strong>Stars along the spoke</strong> mark workflow statuses on one straight radial line.
            </li>
            <li>
              <strong>Drop</strong> a planet on the sun to complete it (absorb).
            </li>
            <li>
              <strong>Spoke color</strong> shows priority; planet glow reflects deadline pressure.
            </li>
            <li>
              <strong>Click</strong> a planet to open its details; hover for a quick summary.
            </li>
          </ul>
        </div>
      </div>
    </>
  )
}

function AudioSettingsPanel({
  open,
  onClose,
}: {
  open: boolean
  onClose: () => void
}) {
  const audio = useOrbitAudio()

  if (!open)
    return null

  return (
    <>
      <button
        type="button"
        className="constellation-guide-backdrop"
        aria-label="Close audio settings"
        onClick={onClose}
      />
      <div
        id="orbit-audio-settings-panel"
        className="constellation-guide-panel constellation-audio-panel"
        role="dialog"
        aria-labelledby="orbit-audio-settings-title"
      >
          <div className="constellation-guide-header constellation-audio-settings-header">
          <div className="constellation-audio-settings-title-row">
            <span className="constellation-audio-settings-title-icon" aria-hidden>
              <Megaphone size={18} strokeWidth={2} />
            </span>
            <h2 id="orbit-audio-settings-title" className="constellation-guide-title">
              Audio settings
            </h2>
          </div>
          <button
            type="button"
            className="constellation-guide-close"
            onClick={onClose}
            aria-label="Close"
          >
            ×
          </button>
        </div>

        <div className="constellation-guide-section">
          <label className="sound-settings-mute">
            <input
              type="checkbox"
              checked={audio.muteAll}
              onChange={(e) => audio.setMuteAll(e.target.checked)}
              onPointerDown={() => void audio.resumeAudio()}
            />
            <span>Mute all audio</span>
          </label>
          <div className="sound-settings-row">
            <label>
              <span>Music</span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.02}
                value={audio.musicVolume}
                disabled={audio.muteAll}
                aria-label="Music volume"
                onPointerDown={() => void audio.resumeAudio()}
                onChange={(e) => audio.setMusicVolume(Number(e.target.value))}
              />
            </label>
            <label>
              <span>SFX</span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.02}
                value={audio.sfxVolume}
                disabled={audio.muteAll}
                aria-label="Sound effects volume"
                onPointerDown={() => void audio.resumeAudio()}
                onChange={(e) => audio.setSfxVolume(Number(e.target.value))}
              />
            </label>
          </div>
        </div>
      </div>
    </>
  )
}

export type SolarSystemProps = {
  selectedTaskId: string | null
  onSelectTask: (id: string | null) => void
  onEditProject?: () => void
  /** Called after project archive finale (e.g. clear selection / stay on home shell). */
  onNavigateHome?: () => void
  /** Increment to run supernova + archive after modal “Mark as Complete” bulk-finishes tasks. */
  projectCompletionSeq?: number
}

// Phase 18–20: light burst absorb; Phase 20 matte planets + cursor snap — see ConstellationScene + jointedPath.

const CLEAN_ARCHIVE_FINALE_S = 5

export function SolarSystem({
  selectedTaskId,
  onSelectTask,
  onEditProject,
  onNavigateHome,
  projectCompletionSeq = 0,
}: SolarSystemProps) {
  const reduceMotion = useReducedMotion()

  const {
    playStatusChime,
    playSupernovaBoom,
    playTaskAbsorbShine,
    resumeAudio,
  } = useOrbitAudio()

  const {
    activeWorkspace,
    browsedArchiveWorkspace,
    browseArchiveId,
    archiveWorkspace,
    updateTaskStatus,
    completeTask,
  } = useOrbit()

  const displayWorkspace = browsedArchiveWorkspace ?? activeWorkspace
  const archiveGallery = browseArchiveId != null

  const tasks = useMemo(
    () =>
      archiveGallery
        ? []
        : (activeWorkspace?.tasks ?? []),
    [activeWorkspace?.tasks, archiveGallery],
  )
  const completedTasks = useMemo(
    () => displayWorkspace?.completedTasks ?? [],
    [displayWorkspace?.completedTasks],
  )

  const canopyRef = useRef<HTMLDivElement>(null)
  const sceneRef = useRef<ConstellationSceneHandle>(null)

  const [canopySize, setCanopySize] = useState({ w: 640, h: 640 })

  useEffect(() => {
    const onGesture = () => void resumeAudio()
    window.addEventListener('pointerdown', onGesture, { passive: true })
    return () => window.removeEventListener('pointerdown', onGesture)
  }, [resumeAudio])

  useLayoutEffect(() => {
    const el = canopyRef.current
    if (!el)
      return
    const ro = new ResizeObserver((entries) => {
      const cr = entries[0]?.contentRect
      if (cr && cr.width > 0 && cr.height > 0)
        setCanopySize({ w: cr.width, h: cr.height })
    })
    ro.observe(el)
    setCanopySize({
      w: el.clientWidth || 640,
      h: el.clientHeight || 640,
    })
    return () => ro.disconnect()
  }, [])

  const [infoGuideOpen, setInfoGuideOpen] = useState(false)
  const [audioSettingsOpen, setAudioSettingsOpen] = useState(false)

  const sortedTasks = useMemo(
    () => [...tasks].sort((a, b) => a.id.localeCompare(b.id)),
    [tasks],
  )

  const dueSig = useMemo(
    () => sortedTasks.map((t) => `${t.id}:${t.dueDate}`).join('|'),
    [sortedTasks],
  )

  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    setNow(new Date())
  }, [dueSig])
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 10_000)
    return () => window.clearInterval(id)
  }, [])

  const taskKey = useMemo(
    () => sortedTasks.map((t) => t.id).join(','),
    [sortedTasks],
  )

  const [spokeByTask, setSpokeByTask] = useState<Record<string, number>>({})

  useEffect(() => {
    setSpokeByTask((prev) => {
      const next = { ...prev }
      const nn = Math.max(1, sortedTasks.length)
      for (let i = 0; i < sortedTasks.length; i++) {
        const t = sortedTasks[i]!
        if (next[t.id] === undefined)
          next[t.id] = spokeAngleRadians(i, nn)
      }
      for (const k of Object.keys(next)) {
        if (!sortedTasks.some((t) => t.id === k))
          delete next[k]
      }
      return next
    })
  }, [taskKey, sortedTasks])

  useEffect(() => {
    let raf = 0
    const loop = () => {
      const nn = Math.max(1, sortedTasks.length)
      setSpokeByTask((prev) => {
        const next = { ...prev }
        let changed = false
        for (let i = 0; i < sortedTasks.length; i++) {
          const t = sortedTasks[i]!
          const tgt = spokeAngleRadians(i, nn)
          const cur = next[t.id]
          if (cur === undefined) {
            next[t.id] = tgt
            changed = true
          }
          else {
            const nv = expDampScalar(
              cur,
              tgt,
              SPOKE_ANGLE_DAMP_LAMBDA,
              1 / 60,
            )
            if (Math.abs(nv - cur) > 1e-7) {
              next[t.id] = nv
              changed = true
            }
          }
        }
        return changed ? next : prev
      })
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
  }, [sortedTasks, taskKey])

  const prevWsRef = useRef<string | undefined>(activeWorkspace?.id)
  const prevLenRef = useRef(sortedTasks.length)
  const [sunAbsorbSwellKey, setSunAbsorbSwellKey] = useState(0)
  const [lightBurstTaskId, setLightBurstTaskId] = useState<string | null>(null)
  const absorbBusyRef = useRef(false)
  const lightBurstTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [finaleBurst, setFinaleBurst] = useState(false)
  const [galacticWarp, setGalacticWarp] = useState(0)
  const [finaleSunFractured, setFinaleSunFractured] = useState(false)
  const finaleIvRef = useRef<ReturnType<typeof setInterval> | null>(null)

  const clearFinaleInterval = useCallback(() => {
    if (finaleIvRef.current) {
      window.clearInterval(finaleIvRef.current)
      finaleIvRef.current = null
    }
    setGalacticWarp(0)
    setFinaleSunFractured(false)
  }, [])

  const runSupernovaFinale = useCallback(
    (
      onComplete?: () => void,
      opts?: { cleanArchive?: boolean },
    ) => {
      clearFinaleInterval()
      playSupernovaBoom()
      const holdS = opts?.cleanArchive ? CLEAN_ARCHIVE_FINALE_S : 1.55
      if (reduceMotion) {
        if (opts?.cleanArchive)
          window.setTimeout(() => onComplete?.(), holdS * 1000)
        else
          onComplete?.()
        return
      }
      setFinaleBurst(true)
      const t0 = performance.now()
      finaleIvRef.current = window.setInterval(() => {
        const t = (performance.now() - t0) / 1000
        const cap = 2.0
        let v = 1.35
        if (t < 0.32)
          v = MathUtils.lerp(1.35, cap, t / 0.32)
        else if (t < 1.35)
          v = MathUtils.lerp(cap, 1.35, (t - 0.32) / 1.03)
        else v = 1.35

        const atBloomPeak =
          t >= 0.12 && t <= 0.42 && v >= cap * 0.94
        setFinaleSunFractured(
          opts?.cleanArchive ? atBloomPeak && t < 1.55 : atBloomPeak,
        )

        let warp = 0
        if (t < 0.48)
          warp = Math.sin(Math.min(1, t / 0.44) * Math.PI) * 0.92
        else if (t < 1.42)
          warp = Math.max(0, 1 - (t - 0.48) / 0.94) * 0.78
        setGalacticWarp(opts?.cleanArchive && t >= 1.55 ? 0 : warp)

        if (t >= holdS) {
          clearFinaleInterval()
          setFinaleBurst(false)
          setGalacticWarp(0)
          setFinaleSunFractured(false)
          onComplete?.()
        }
      }, 33)
    },
    [clearFinaleInterval, reduceMotion, playSupernovaBoom],
  )

  useEffect(() => () => clearFinaleInterval(), [clearFinaleInterval])

  useEffect(() => {
    return () => {
      if (lightBurstTimerRef.current)
        clearTimeout(lightBurstTimerRef.current)
    }
  }, [])

  useEffect(() => {
    const wid = activeWorkspace?.id
    if (prevWsRef.current !== wid) {
      prevWsRef.current = wid
      prevLenRef.current = sortedTasks.length
      clearFinaleInterval()
      setFinaleBurst(false)
      setGalacticWarp(0)
      setFinaleSunFractured(false)
      if (lightBurstTimerRef.current) {
        clearTimeout(lightBurstTimerRef.current)
        lightBurstTimerRef.current = null
      }
      absorbBusyRef.current = false
      setLightBurstTaskId(null)
      return
    }

    if (archiveGallery)
      return

    const cur = sortedTasks.length
    const prev = prevLenRef.current
    if (prev > 0 && cur === 0) {
      if (!consumeAutomaticEmptyOrbitCelebrationSuppress()) {
        const widFinish = activeWorkspace?.id
        if (widFinish) {
          runSupernovaFinale(
            () => {
              archiveWorkspace(widFinish)
              onNavigateHome?.()
            },
            { cleanArchive: true },
          )
        }
      }
      prevLenRef.current = cur
      return
    }
    prevLenRef.current = cur
  }, [
    activeWorkspace?.id,
    sortedTasks.length,
    archiveGallery,
    reduceMotion,
    runSupernovaFinale,
    clearFinaleInterval,
    archiveWorkspace,
    onNavigateHome,
  ])

  const [tip, setTip] = useState<{ task: OrbitTask; x: number; y: number } | null>(
    null,
  )
  const [draggingTaskId, setDraggingTaskId] = useState<string | null>(null)

  const [sunOpen, setSunOpen] = useState(false)
  const [sunHover, setSunHover] = useState<{ x: number; y: number } | null>(
    null,
  )

  const statusToastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [statusToast, setStatusToast] = useState<string | null>(null)
  useEffect(() => {
    return () => {
      if (statusToastTimerRef.current)
        clearTimeout(statusToastTimerRef.current)
    }
  }, [])

  const lastProjectCompletionSeqRef = useRef(0)
  useEffect(() => {
    if (projectCompletionSeq === 0)
      return
    if (projectCompletionSeq === lastProjectCompletionSeqRef.current)
      return
    lastProjectCompletionSeqRef.current = projectCompletionSeq
    if (archiveGallery)
      return
    const wid = activeWorkspace?.id
    if (!wid)
      return
    if (statusToastTimerRef.current)
      clearTimeout(statusToastTimerRef.current)
    setStatusToast('Project Complete!')
    statusToastTimerRef.current = window.setTimeout(() => {
      setStatusToast(null)
      statusToastTimerRef.current = null
    }, 1600)
    runSupernovaFinale(
      () => {
        archiveWorkspace(wid)
        onNavigateHome?.()
      },
      { cleanArchive: true },
    )
  }, [
    projectCompletionSeq,
    activeWorkspace?.id,
    archiveWorkspace,
    onNavigateHome,
    runSupernovaFinale,
    archiveGallery,
  ])

  const lightBurstId = lightBurstTaskId

  const { w: cw, h: ch } = canopySize
  const cx = cw / 2
  const cy = ch / 2
  const canopyRadius = Math.min(cw, ch) / 2
  const maxSpoke = Math.max(
    40,
    canopyRadius * CONSTELLATION_SPOKE_FRAC - CONSTELLATION_PLANET_INSET_PX,
  )

  const constellationFocus = useMemo(() => {
    if (reduceMotion)
      return { scale: 1, origin: '50% 50%' as const }
    if (!selectedTaskId || lightBurstId === selectedTaskId)
      return { scale: 1, origin: '50% 50%' as const }
    const nTotal = Math.max(1, sortedTasks.length)
    const idx = sortedTasks.findIndex((t) => t.id === selectedTaskId)
    if (idx < 0)
      return { scale: 1, origin: '50% 50%' as const }
    const task = sortedTasks[idx]!
    const angleRad = spokeAngleRadians(idx, nTotal)
    const dist = distanceForStatus(task.status, maxSpoke)
    const pos = starCenterFromSun(cx, cy, angleRad, dist)
    return {
      scale: 1.13,
      origin: `${(pos.x / Math.max(1, cw)) * 100}% ${(pos.y / Math.max(1, ch)) * 100}%`,
    }
  }, [
    reduceMotion,
    sortedTasks,
    selectedTaskId,
    lightBurstId,
    cw,
    ch,
    cx,
    cy,
    maxSpoke,
  ])

  const beginAbsorb = useCallback(
    (taskId: string) => {
      if (archiveGallery)
        return
      const task = tasks.find((t) => t.id === taskId)
      if (!task)
        return
      if (absorbBusyRef.current)
        return
      absorbBusyRef.current = true
      playTaskAbsorbShine()
      setSunAbsorbSwellKey((n) => n + 1)
      setLightBurstTaskId(taskId)
      onSelectTask(null)
      setTip(null)
      if (lightBurstTimerRef.current)
        clearTimeout(lightBurstTimerRef.current)
      lightBurstTimerRef.current = window.setTimeout(() => {
        lightBurstTimerRef.current = null
        completeTask(taskId)
        setLightBurstTaskId(null)
        absorbBusyRef.current = false
        if (statusToastTimerRef.current)
          clearTimeout(statusToastTimerRef.current)
        setStatusToast('Status: Complete')
        statusToastTimerRef.current = window.setTimeout(() => {
          setStatusToast(null)
          statusToastTimerRef.current = null
        }, 1000)
      }, 500)
    },
    [archiveGallery, completeTask, onSelectTask, tasks, playTaskAbsorbShine],
  )

  const handleMarkProjectComplete = useCallback(() => {
    if (!activeWorkspace || archiveGallery)
      return
    const ok = window.confirm(
      `Mark “${activeWorkspace.title}” complete? This orbit will be archived; completed tasks stay in its history.`,
    )
    if (!ok)
      return
    const wid = activeWorkspace.id
    runSupernovaFinale(
      () => {
        archiveWorkspace(wid)
        setSunOpen(false)
        onNavigateHome?.()
      },
      { cleanArchive: true },
    )
  }, [
    activeWorkspace,
    archiveGallery,
    archiveWorkspace,
    runSupernovaFinale,
    onNavigateHome,
  ])

  const handleDragSpoke = useCallback(
    (task: OrbitTask, point: { x: number; y: number }) => {
      const rect = canopyRef.current?.getBoundingClientRect()
      if (!rect)
        return

      const px = point.x
      const py = point.y

      let dropOnSun = false
      const sunEl = sceneRef.current?.getSunRect()
      if (sunEl) {
        const scx = sunEl.left + sunEl.width / 2
        const scy = sunEl.top + sunEl.height / 2
        const coreR = (Math.min(sunEl.width, sunEl.height) / 2) * 0.78
        dropOnSun = Math.hypot(px - scx, py - scy) <= coreR
      }

      if (dropOnSun) {
        beginAbsorb(task.id)
        return
      }

      const canopyR = Math.min(rect.width, rect.height) / 2
      const ms = Math.max(
        40,
        canopyR * CONSTELLATION_SPOKE_FRAC - CONSTELLATION_PLANET_INSET_PX,
      )
      const n = Math.max(1, sortedTasks.length)
      const idx = sortedTasks.findIndex((t) => t.id === task.id)
      if (idx < 0)
        return
      const angle =
        spokeByTask[task.id] ?? spokeAngleRadians(idx, n)
      const pad = sunPadForMaxSpoke(ms)
      const controls = buildJointControlPointsWorld(
        task.id,
        cw / 2,
        ch / 2,
        angle,
        ms,
        pad,
      )
      const layPx =
        ((point.x - rect.left) / rect.width) * cw
      const layPy =
        ((point.y - rect.top) / rect.height) * ch
      const [wx, wy] = layoutPixelToWorld(layPx, layPy, cw / 2, ch / 2)
      const spinRZ = sceneRef.current?.getSpinRotationZ() ?? 0
      const { x: localX, y: localY } = worldPlaneXYToSpinLocalXY(
        wx,
        wy,
        spinRZ,
      )
      const snapR = workflowStrictSnapRadiusWorld(controls)
      const next = strictNearestWorkflowStatus(
        controls,
        localX,
        localY,
        snapR,
        task.status,
      )
      if (next !== task.status) {
        flushSync(() => updateTaskStatus(task.id, next))
        playStatusChime()
        if (statusToastTimerRef.current)
          clearTimeout(statusToastTimerRef.current)
        setStatusToast(`Status: ${STATUS_LABEL[next]}`)
        statusToastTimerRef.current = window.setTimeout(() => {
          setStatusToast(null)
          statusToastTimerRef.current = null
        }, 1000)
      }
    },
    [
      beginAbsorb,
      sortedTasks,
      updateTaskStatus,
      cw,
      ch,
      spokeByTask,
      playStatusChime,
    ],
  )

  const celestialHue = useMemo(
    () =>
      displayWorkspace
        ? displayWorkspace.celestialHue ?? pickCelestialHue(displayWorkspace.id)
        : '#22d3ee',
    [displayWorkspace?.celestialHue, displayWorkspace?.id],
  )

  if (!displayWorkspace) {
    return (
      <div className="solar-root solar-root--empty" role="status">
        <div className="solar-empty-card">
          <p className="solar-empty-title">No active orbit</p>
          <p className="solar-empty-body">
            Every project keeps its own constellation and tasks. Create one from
            the bottom-left control or pick another active workspace from the header.
          </p>
        </div>
      </div>
    )
  }

  const project = displayWorkspace

  return (
    <div className="solar-root">
      <GalacticStarfield
        reduceMotion={Boolean(reduceMotion)}
        warpStrength={galacticWarp}
      />
      <button
        type="button"
        className="constellation-audio-bubble"
        onClick={() => {
          setAudioSettingsOpen((o) => !o)
          setInfoGuideOpen(false)
        }}
        aria-expanded={audioSettingsOpen}
        aria-controls="orbit-audio-settings-panel"
        aria-label="Audio settings"
      >
        <span className="constellation-audio-bubble-icon" aria-hidden>
          <Megaphone size={18} strokeWidth={2} />
        </span>
      </button>

      <button
        type="button"
        className="constellation-info-bubble"
        onClick={() => {
          setInfoGuideOpen((o) => !o)
          setAudioSettingsOpen(false)
        }}
        aria-expanded={infoGuideOpen}
        aria-controls="constellation-guide-panel"
        aria-label="Constellation guide and legend"
      >
        <span className="constellation-info-bubble-icon" aria-hidden>
          i
        </span>
      </button>

      <AudioSettingsPanel
        open={audioSettingsOpen}
        onClose={() => setAudioSettingsOpen(false)}
      />

      <ConstellationGuidePanel
        open={infoGuideOpen}
        onClose={() => setInfoGuideOpen(false)}
      />

      <div
        className="solar-canopy solar-canopy--constellation"
        ref={canopyRef}
      >
        <motion.div
          className="constellation-viewport constellation-viewport--r3f"
          style={{ transformOrigin: constellationFocus.origin }}
          initial={false}
          animate={{ scale: constellationFocus.scale }}
          transition={
            reduceMotion
              ? { duration: 0 }
              : { type: 'spring', stiffness: 120, damping: 14, mass: 0.85 }
          }
        >
          <ConstellationScene
            ref={sceneRef}
            cw={cw}
            ch={ch}
            cx={cx}
            cy={cy}
            maxSpoke={maxSpoke}
            sortedTasks={sortedTasks}
            lightBurstTaskId={lightBurstTaskId}
            now={now}
            selectedTaskId={selectedTaskId}
            draggingTaskId={draggingTaskId}
            reduceMotion={Boolean(reduceMotion)}
            spokeByTask={spokeByTask}
            finaleBurstActive={finaleBurst}
            sunAbsorbSwellKey={sunAbsorbSwellKey}
            celestialHue={celestialHue}
            finaleSunFractured={finaleSunFractured}
            onSelectTask={onSelectTask}
            onHoverTip={setTip}
            onDragStart={setDraggingTaskId}
            onDragEndSpoke={handleDragSpoke}
            onDragFinish={() => setDraggingTaskId(null)}
            onSunClick={() => {
              setTip(null)
              setSunHover(null)
              if (archiveGallery)
                setSunOpen(true)
              else onEditProject?.()
            }}
            onSunWellCapture={beginAbsorb}
            onSunPointerOver={(e) =>
              setSunHover({ x: e.clientX, y: e.clientY })}
            onSunPointerMove={(e) =>
              setSunHover({ x: e.clientX, y: e.clientY })}
            onSunPointerOut={() => setSunHover(null)}
            onSunContextMenu={(e) => {
              e.stopPropagation()
              e.nativeEvent.preventDefault()
              setTip(null)
              setSunOpen(true)
            }}
          />
        </motion.div>
      </div>

      {sunHover && !sunOpen && !selectedTaskId ? (
        <motion.div
          className="orbit-hover-card project-sun-hover-card"
          initial={{ opacity: 0, y: -4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.15 }}
          style={{ left: sunHover.x + 14, top: sunHover.y + 12 }}
          role="status"
        >
          <div className="orbit-hover-title">{project.title}</div>
          <div className="orbit-hover-meta project-sun-hover-meta">
            <span className="orbit-hover-muted">
              {archiveGallery ? 'Galactic Archive — history' : 'North star'}
            </span>
            <p className="project-sun-hover-goal">
              {project.goal?.trim() || 'No goal set yet.'}
            </p>
            <span className="orbit-hover-muted">Description</span>
            <p className="project-sun-hover-desc">
              {project.description?.trim() || 'No description yet.'}
            </p>
          </div>
        </motion.div>
      ) : null}

      {tip && !sunHover && !sunOpen && !selectedTaskId ? (
        <motion.div
          className="orbit-hover-card"
          initial={{ opacity: 0, y: -4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.15 }}
          style={{ left: tip.x + 12, top: tip.y + 12 }}
          role="status"
          aria-live="polite"
        >
          <div className="orbit-hover-title">{tip.task.title}</div>
          <div className="orbit-hover-meta orbit-hover-meta--planet">
            <div className="orbit-hover-tags">
              <span
                className={`pill priority-pill pill-${tip.task.priority.toLowerCase()}`}
              >
                {tip.task.priority}
              </span>
              {daysUntilDueCalendar(tip.task.dueDate, now) < 0 ? (
                <span className="orbit-overdue-chip">Overdue</span>
              ) : null}
            </div>
            <span className="orbit-hover-muted orbit-hover-muted--planet-sub">
              {daysUntilDueCalendar(tip.task.dueDate, now) < 0
                ? tip.task.dueDate
                : `${formatDuePhrase(tip.task.dueDate, now)} · ${tip.task.dueDate}`}
            </span>
          </div>
        </motion.div>
      ) : null}

      {statusToast ? (
        <div className="orbit-status-toast" role="status" aria-live="polite">
          {statusToast}
        </div>
      ) : null}

      <SunHubModal
        open={sunOpen}
        onClose={() => setSunOpen(false)}
        projectTitle={project.title}
        goal={project.goal}
        description={project.description}
        completed={completedTasks}
        canArchive={!archiveGallery}
        archiveView={archiveGallery}
        initialTab={archiveGallery ? 'history' : 'project'}
        onMarkProjectComplete={
          archiveGallery ? undefined : handleMarkProjectComplete
        }
      />
    </div>
  )
}

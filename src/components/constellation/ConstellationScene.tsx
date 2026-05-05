import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { Line, OrthographicCamera } from '@react-three/drei'
import { Bloom, EffectComposer, Vignette } from '@react-three/postprocessing'
import { BlendFunction } from 'postprocessing'
import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type RefObject,
} from 'react'
import * as THREE from 'three'
import { STATUS_RING_ORDER, type OrbitTask } from '../../mockData'
import { spokeAngleRadians } from '../../constellationLayout'
import {
  getMeshWorldCenter,
  worldSphereToClientRect,
  worldPlaneXYToSpinLocalXY,
} from '../../constellationWorld'
import {
  daysUntilDueCalendar,
  getTaskDeadlineVisuals,
} from '../../duePhrase'
import { expDampScalar } from '../../constellationMotion'
import { planetRadius3d } from './planetSizing'
import { ConstellationMarkerStar } from './ConstellationMarkerStar'
import {
  buildDragPolylineWithExit,
  buildJointControlPointsWorld,
  closestPointOnPolylineXY,
  SPOKE_OUTER_CAP_INDEX,
  sunPadForMaxSpoke,
  workflowJointWorld,
} from './jointedPath'
import { SunDisc, SUN_RADIUS } from './SunDisc'

export { SUN_RADIUS }

/** Phase 19 / 21: mesh emissive intensity; pairs with Bloom 0.01 / 2.5. */
export const PLANET_BASE_EMISSIVE = 6 as const

/** Overdue: keep emissive low so bloom does not wash slate to white. */
const PLANET_OVERDUE_EMISSIVE_INTENSITY = 0.42 as const
const PLANET_GENESIS_OPACITY_OVERDUE = 0.12
const PLANET_GENESIS_OPACITY_OVERDUE_RM = 0.06

function emissiveBloomFromBase(albedoHex: string): string {
  const c = new THREE.Color(albedoHex)
  c.lerp(new THREE.Color('#ffffff'), 0.26)
  return `#${c.getHexString()}`
}

function makePlanetGenesisRadialTexture(): THREE.CanvasTexture {
  const size = 128
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')
  if (!ctx)
    throw new Error('2d context')
  const cx = size / 2
  const g = ctx.createRadialGradient(cx, cx, 0, cx, cx, cx * 0.98)
  g.addColorStop(0, 'rgba(255,255,255,1)')
  g.addColorStop(0.4, 'rgba(255,255,255,0.48)')
  g.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, size, size)
  return new THREE.CanvasTexture(canvas)
}

/** Single spoke from sun to outer cap — uniform thickness, flat opacity. */
const RIBBON_LINE_WIDTH = 1.8
const RIBBON_OPACITY = 0.44
/** Matches mesh `emissiveIntensity` ≈ 1.5 on priority spokes (Lines have no emissive slot). */
const SPOKE_LINE_GLOW_SCALAR = 1.5 as const

const PRIORITY_LINE: Record<string, string> = {
  p0: '#22d3ee',
  p1: '#a78bfa',
  p2: '#f472b6',
}

function spokeRibbonColor(hex: string): string {
  const c = new THREE.Color(hex)
  c.multiplyScalar(SPOKE_LINE_GLOW_SCALAR)
  c.r = Math.min(1, c.r)
  c.g = Math.min(1, c.g)
  c.b = Math.min(1, c.b)
  return `#${c.getHexString()}`
}

/** Idle tableau rotation (rad/s); clockwise in XY when viewed from +Z. */
const IDLE_CONSTELLATION_SPIN_RAD_S = 0.052

/** Phase 20: red-alert shake (rad/s); amplitude × sphere radius. */
const SHAKE_FREQ_RAD_S = 38
const SHAKE_AMP_FACTOR = 0.045
const PLANET_GENESIS_OPACITY = 0.6
const PLANET_GENESIS_OPACITY_RM = 0.32

/** One segment: sun center → outer cap (covers sun-pad through status 3 + cap). */
function StraightSpokeRibbon({
  outerCap,
  color,
  reduceMotion,
}: {
  outerCap: THREE.Vector3
  color: string
  reduceMotion: boolean
}) {
  const pts = useMemo(
    () =>
      [
        [0, 0, 0],
        [outerCap.x, outerCap.y, outerCap.z],
      ] as [number, number, number][],
    [outerCap.x, outerCap.y, outerCap.z],
  )
  const lineColor = useMemo(() => spokeRibbonColor(color), [color])
  return (
    <Line
      points={pts}
      color={lineColor}
      lineWidth={RIBBON_LINE_WIDTH}
      transparent
      opacity={reduceMotion ? 0.2 : RIBBON_OPACITY}
      toneMapped={false}
      dashed={false}
    />
  )
}

function PlanetSphere({
  task,
  baseWorld,
  pathPoints,
  radius,
  now,
  selected,
  dragging,
  lightBurst,
  reduceMotion,
  jitterSeed,
  onSunWellCapture,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  onPlanetClick,
  onPointerEnter,
  onPointerLeave,
  meshRef,
  spinGroupRef,
}: {
  task: OrbitTask
  baseWorld: [number, number, number]
  pathPoints: THREE.Vector3[]
  /** Spin tableau root — drag projection uses inverse spin vs polyline space. */
  spinGroupRef: RefObject<THREE.Group | null>
  radius: number
  now: Date
  selected: boolean
  dragging: boolean
  lightBurst: boolean
  reduceMotion: boolean
  jitterSeed: number
  onSunWellCapture: () => void
  onPointerDown: (e: ThreeEvent<PointerEvent>) => void
  onPointerMove: (e: ThreeEvent<PointerEvent>) => void
  onPointerUp: (e: ThreeEvent<PointerEvent>) => void
  onPlanetClick: () => void
  onPointerEnter: (e: ThreeEvent<PointerEvent>) => void
  onPointerLeave: (e: ThreeEvent<PointerEvent>) => void
  meshRef: (m: THREE.Mesh | null) => void
}) {
  const { raycaster, pointer, camera } = useThree()
  const zPlane = useMemo(() => new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), [])
  const planeHit = useRef(new THREE.Vector3())
  const dragScratch = useRef(new THREE.Vector3())
  const dragPos = useRef(new THREE.Vector3())
  const wellFired = useRef(false)
  const matRef = useRef<THREE.MeshStandardMaterial>(null)
  const genesisMatRef = useRef<THREE.SpriteMaterial>(null)
  const genesisMap = useMemo(() => makePlanetGenesisRadialTexture(), [])
  const [hovered, setHovered] = useState(false)
  const hoverAmt = useRef(0)

  const groupRef = useRef<THREE.Group>(null)
  const base = useRef(new THREE.Vector3(...baseWorld))
  const sunWellDebugLastMs = useRef(0)

  const visuals = useMemo(() => getTaskDeadlineVisuals(task, now), [task.dueDate, now])
  const dayD = useMemo(() => daysUntilDueCalendar(task.dueDate, now), [task.dueDate, now])
  const isOverdue = dayD < 0

  void selected
  /** Tight window before due — same urgency band as red matte + shake. */
  const showDeadlineRing = dayD >= 0 && dayD < 3

  const genesisOpacity =
    isOverdue
      ? reduceMotion ? PLANET_GENESIS_OPACITY_OVERDUE_RM : PLANET_GENESIS_OPACITY_OVERDUE
      : reduceMotion ? PLANET_GENESIS_OPACITY_RM : PLANET_GENESIS_OPACITY
  const emissiveTintHex = isOverdue
    ? visuals.color
    : emissiveBloomFromBase(visuals.color)
  const emissiveIntensity = isOverdue
    ? PLANET_OVERDUE_EMISSIVE_INTENSITY
    : PLANET_BASE_EMISSIVE

  const bx = baseWorld[0]
  const by = baseWorld[1]
  const bz = baseWorld[2]

  useEffect(() => {
    base.current.set(bx, by, bz)
  }, [bx, by, bz])

  useLayoutEffect(() => {
    if (dragging || lightBurst)
      return
    const g = groupRef.current
    if (g)
      g.position.set(bx, by, bz)
  }, [dragging, lightBurst, bx, by, bz])

  useEffect(() => {
    if (dragging)
      wellFired.current = false
  }, [dragging])

  useEffect(() => {
    const m = matRef.current
    const gm = genesisMatRef.current
    if (!m || lightBurst)
      return
    m.color.set(visuals.color)
    m.emissive.set(emissiveTintHex)
    m.emissiveIntensity = emissiveIntensity
    if (gm) {
      gm.color.set(visuals.color)
      gm.opacity = genesisOpacity
    }
  }, [visuals.color, lightBurst, emissiveTintHex, emissiveIntensity, genesisOpacity])

  useFrame((state, delta) => {
    const g = groupRef.current
    const mat = matRef.current
    if (!g || !mat)
      return
    const b = base.current
    const t = state.clock.elapsedTime
    const dt = Math.min(delta, 0.05)
    hoverAmt.current = expDampScalar(
      hoverAmt.current,
      hovered && !dragging && !lightBurst ? 1 : 0,
      14,
      dt,
    )
    const h = hoverAmt.current
    const hScale = 1 + 0.06 * h

    /** Absorb burst: hide — white emissive sphere + genesis read as a “ghost sun” at drop site. */
    if (lightBurst)
      return

    if (dragging) {
      raycaster.setFromCamera(pointer, camera)
      const hit = raycaster.ray.intersectPlane(zPlane, planeHit.current)
      if (hit) {
        const rz = spinGroupRef.current?.rotation.z ?? 0
        const loc = worldPlaneXYToSpinLocalXY(hit.x, hit.y, rz)
        planeHit.current.set(loc.x, loc.y, hit.z)
        closestPointOnPolylineXY(pathPoints, planeHit.current, dragScratch.current)
      }
      else dragScratch.current.copy(b)
      dragPos.current.copy(dragScratch.current)
      g.position.copy(dragPos.current)

      const distSun = dragPos.current.length()
      const crush = THREE.MathUtils.clamp(
        1 - distSun / (SUN_RADIUS + radius * 0.6),
        0,
        1,
      )
      const squash = (1 - crush * 0.1) * hScale
      const stretch = (1 + crush * 0.52) * hScale
      const dirX = -dragPos.current.x
      const dirY = -dragPos.current.y
      const ang = Math.atan2(dirY, dirX)
      g.rotation.set(0, 0, ang + Math.PI / 2)
      g.scale.set(squash, squash, stretch)
      mat.color.set(visuals.color)
      mat.emissive.set(emissiveTintHex)
      mat.emissiveIntensity = emissiveIntensity
      const gm = genesisMatRef.current
      if (gm) {
        gm.color.set(visuals.color)
        gm.opacity = genesisOpacity
      }

      if (import.meta.env.DEV) {
        const nowMs = performance.now()
        if (nowMs - sunWellDebugLastMs.current > 200) {
          sunWellDebugLastMs.current = nowMs
          console.log('[Orbit SunWell]', {
            taskId: task.id,
            distSun,
            SUN_RADIUS,
            insideWell: distSun < SUN_RADIUS,
          })
        }
      }

      if (distSun < SUN_RADIUS && !wellFired.current) {
        wellFired.current = true
        onSunWellCapture()
      }
      return
    }

    g.rotation.set(0, 0, 0)
    let jx = 0
    let jy = 0
    if (visuals.isShaking && !reduceMotion) {
      jx =
        Math.sin(t * SHAKE_FREQ_RAD_S + jitterSeed) *
        radius *
        SHAKE_AMP_FACTOR
      jy =
        Math.cos(t * SHAKE_FREQ_RAD_S * 1.07 + jitterSeed * 1.2) *
        radius *
        SHAKE_AMP_FACTOR
    }
    g.position.set(b.x + jx, b.y + jy, b.z)
    g.scale.setScalar(hScale)
    mat.color.set(visuals.color)
    mat.emissive.set(emissiveTintHex)
    mat.emissiveIntensity = emissiveIntensity
    const gm = genesisMatRef.current
    if (gm) {
      gm.color.set(visuals.color)
      gm.opacity = genesisOpacity
    }
  })

  const genesisWorld = radius * 5

  return (
    <group ref={groupRef} visible={!lightBurst}>
      <sprite
        position={[0, 0, -radius * 0.28 - 0.12]}
        scale={[genesisWorld, genesisWorld, 1]}
        renderOrder={-2}
        raycast={() => null}
      >
        <spriteMaterial
          ref={genesisMatRef}
          map={genesisMap}
          transparent
          opacity={genesisOpacity}
          depthWrite={false}
          toneMapped={false}
          blending={THREE.AdditiveBlending}
        />
      </sprite>
      {showDeadlineRing ? (
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <ringGeometry args={[radius * 1.35, radius * 1.52, 48]} />
          <meshStandardMaterial
            color="#fca5a5"
            emissive="#000000"
            emissiveIntensity={0}
            transparent
            opacity={0.38}
            toneMapped
            metalness={0.15}
            roughness={0.55}
            side={THREE.DoubleSide}
          />
        </mesh>
      ) : null}
      <mesh
        ref={meshRef}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onClick={(e) => {
          e.stopPropagation()
          onPlanetClick()
        }}
        onPointerEnter={(e) => {
          setHovered(true)
          onPointerEnter(e)
        }}
        onPointerLeave={(e) => {
          setHovered(false)
          onPointerLeave(e)
        }}
      >
        <sphereGeometry args={[radius, 40, 40]} />
        <meshStandardMaterial
          ref={matRef}
          key={`${task.id}-${task.dueDate}-${visuals.color}`}
          color={visuals.color}
          roughness={0.88}
          metalness={0.06}
          emissive={emissiveTintHex}
          emissiveIntensity={emissiveIntensity}
          toneMapped
        />
      </mesh>
    </group>
  )
}

function TaskConstellationTracks({
  task,
  index,
  cx,
  cy,
  maxSpoke,
  sunPad,
  spokeAngleRad,
  now,
  selectedTaskId,
  draggingTaskId,
  lightBurstTaskId,
  reduceMotion,
  registerMesh,
  handlePlanetPointerDown,
  handlePlanetPointerMove,
  handlePlanetPointerUp,
  handlePlanetClick,
  onHoverTip,
  onSunWellCapture,
  spinGroupRef,
}: {
  task: OrbitTask
  index: number
  cx: number
  cy: number
  maxSpoke: number
  sunPad: number
  spokeAngleRad: number
  now: Date
  selectedTaskId: string | null
  draggingTaskId: string | null
  lightBurstTaskId: string | null
  reduceMotion: boolean
  registerMesh: (id: string, m: THREE.Mesh | null) => void
  handlePlanetPointerDown: (task: OrbitTask, e: ThreeEvent<PointerEvent>) => void
  handlePlanetPointerMove: (e: ThreeEvent<PointerEvent>) => void
  handlePlanetPointerUp: (task: OrbitTask, e: ThreeEvent<PointerEvent>) => void
  handlePlanetClick: (taskId: string) => void
  onHoverTip: (tip: { task: OrbitTask; x: number; y: number } | null) => void
  onSunWellCapture: (taskId: string) => void
  spinGroupRef: RefObject<THREE.Group | null>
}) {
  const controls = useMemo(
    () =>
      buildJointControlPointsWorld(
        task.id,
        cx,
        cy,
        spokeAngleRad,
        maxSpoke,
        sunPad,
      ),
    [task.id, cx, cy, spokeAngleRad, maxSpoke, sunPad],
  )
  const pathPoints = useMemo(
    () => buildDragPolylineWithExit(controls),
    [controls],
  )
  const outerCap = controls[SPOKE_OUTER_CAP_INDEX]!
  const baseJoint = useMemo(
    () => workflowJointWorld(controls, task.status),
    [controls, task.status],
  )
  const world = [baseJoint.x, baseJoint.y, baseJoint.z] as [
    number,
    number,
    number,
  ]
  const prio = task.priority.toLowerCase()
  const color = PRIORITY_LINE[prio] ?? '#94a3b8'
  const dragging = draggingTaskId === task.id

  const markerMeta: {
    st: (typeof STATUS_RING_ORDER)[number]
    idx: number
  }[] = [
    { st: 'in_review', idx: 1 },
    { st: 'in_development', idx: 2 },
    { st: 'not_started', idx: 3 },
  ]

  return (
    <group>
      <StraightSpokeRibbon
        outerCap={outerCap}
        color={color}
        reduceMotion={reduceMotion}
      />
      {markerMeta.map(({ st, idx }) => {
        const p = controls[idx]
        if (!p)
          return null
        const tint =
          st === 'not_started'
            ? '#00d4ff'
            : st === 'in_development'
              ? '#ffcc00'
              : '#ff4d4d'
        return (
          <ConstellationMarkerStar
            key={`${task.id}-${st}`}
            position={[p.x, p.y, p.z]}
            tint={tint}
            phase={index * 2.9 + idx * 1.7}
            reduceMotion={reduceMotion}
          />
        )
      })}
      <PlanetSphere
        task={task}
        baseWorld={world}
        pathPoints={pathPoints}
        spinGroupRef={spinGroupRef}
        radius={planetRadius3d(task.priority)}
        now={now}
        selected={task.id === selectedTaskId}
        dragging={dragging}
        lightBurst={task.id === lightBurstTaskId}
        reduceMotion={reduceMotion}
        jitterSeed={index * 5.17}
        onSunWellCapture={() => onSunWellCapture(task.id)}
        meshRef={(m) => registerMesh(task.id, m)}
        onPointerDown={(e) => handlePlanetPointerDown(task, e)}
        onPointerMove={handlePlanetPointerMove}
        onPointerUp={(e) => handlePlanetPointerUp(task, e)}
        onPlanetClick={() => handlePlanetClick(task.id)}
        onPointerEnter={(e) =>
          onHoverTip({ task, x: e.clientX, y: e.clientY })}
        onPointerLeave={() => onHoverTip(null)}
      />
    </group>
  )
}

export type ConstellationSceneHandle = {
  getPlanetRect: (id: string) => DOMRect | null
  getSunRect: () => DOMRect | null
  /** Spin-group Z rotation (rad); snap math uses inverse into layout space. */
  getSpinRotationZ: () => number
}

/** High-velocity particle burst + additive points (supernova finale). */
function ConstellationFinaleBurst({
  active,
  reduceMotion,
}: {
  active: boolean
  reduceMotion: boolean
}) {
  const n = 2200
  const pointsRef = useRef<THREE.Points>(null)
  const positions = useMemo(() => new Float32Array(n * 3), [n])
  const velocities = useMemo(() => new Float32Array(n * 3), [n])
  const burst = useRef(false)

  useEffect(() => {
    if (!active || reduceMotion)
      return
    burst.current = true
    const pos = positions
    const vel = velocities
    for (let i = 0; i < n; i++) {
      const i3 = i * 3
      const ring = Math.random() < 0.18
      let bx = 0
      let by = 0
      let bz = (Math.random() - 0.5) * 3
      if (ring) {
        const ang = Math.random() * Math.PI * 2
        const rad = 14 + Math.random() * 36
        bx = Math.cos(ang) * rad * 0.35
        by = Math.sin(ang) * rad * 0.35
        bz += (Math.random() - 0.5) * 6
      }
      pos[i3] = bx + (Math.random() - 0.5) * 6
      pos[i3 + 1] = by + (Math.random() - 0.5) * 6
      pos[i3 + 2] = bz
      const dx = pos[i3] * 0.02 + (Math.random() - 0.5)
      const dy = pos[i3 + 1] * 0.02 + (Math.random() - 0.5)
      const dz = pos[i3 + 2] * 0.08
      const m = Math.hypot(dx, dy, dz) || 1
      const spd = 95 + Math.random() * 190
      vel[i3] = (dx / m) * spd
      vel[i3 + 1] = (dy / m) * spd
      vel[i3 + 2] = (dz / m) * spd * 0.5
    }
  }, [active, reduceMotion, n, positions, velocities])

  useEffect(() => {
    if (!active)
      burst.current = false
  }, [active])

  useFrame((_, delta) => {
    if (!burst.current || reduceMotion)
      return
    const dt = Math.min(delta, 0.035)
    for (let i = 0; i < n; i++) {
      const i3 = i * 3
      positions[i3] += velocities[i3] * dt
      positions[i3 + 1] += velocities[i3 + 1] * dt
      positions[i3 + 2] += velocities[i3 + 2] * dt
      velocities[i3] *= 0.988
      velocities[i3 + 1] *= 0.988
    }
    const pa = pointsRef.current?.geometry.getAttribute(
      'position',
    ) as THREE.BufferAttribute | undefined
    if (pa)
      pa.needsUpdate = true
  })

  if (reduceMotion || !active)
    return null

  return (
    <points ref={pointsRef} frustumCulled={false} renderOrder={20}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial
        size={2.8}
        color="#fffbeb"
        transparent
        opacity={0.88}
        toneMapped={false}
        depthWrite={false}
        blending={THREE.AdditiveBlending}
        sizeAttenuation
      />
    </points>
  )
}

export type ConstellationSceneProps = {
  cw: number
  ch: number
  cx: number
  cy: number
  maxSpoke: number
  sortedTasks: OrbitTask[]
  /** Task id undergoing sun absorb — light burst (0.5s) before removal. */
  lightBurstTaskId: string | null
  now: Date
  selectedTaskId: string | null
  draggingTaskId: string | null
  reduceMotion: boolean
  /** Smoothed polar angle per task id — must match `handleDragSpoke` control construction. */
  spokeByTask: Record<string, number>
  finaleBurstActive: boolean
  /** Increments when a task is absorbed — drives sun swell animation. */
  sunAbsorbSwellKey: number
  /** Project accent (sun + flares). */
  celestialHue: string
  /** At Bloom peak, sun mesh becomes fractured “shatter” geometry. */
  finaleSunFractured: boolean
  onSelectTask: (id: string) => void
  onHoverTip: (tip: { task: OrbitTask; x: number; y: number } | null) => void
  onDragStart: (taskId: string) => void
  onDragEndSpoke: (task: OrbitTask, clientPoint: { x: number; y: number }) => void
  onDragFinish: () => void
  onSunClick: () => void
  onSunWellCapture: (taskId: string) => void
  onSunPointerOver?: (e: ThreeEvent<PointerEvent>) => void
  onSunPointerOut?: (e: ThreeEvent<PointerEvent>) => void
  onSunPointerMove?: (e: ThreeEvent<PointerEvent>) => void
  /** Right-click / long-press context: open sun hub, mark complete, etc. */
  onSunContextMenu?: (e: ThreeEvent<MouseEvent>) => void
}

const SceneContent = forwardRef<
  ConstellationSceneHandle,
  ConstellationSceneProps
>(function SceneContent(
  {
    cw,
    ch,
    cx,
    cy,
    maxSpoke,
    sortedTasks,
    lightBurstTaskId,
    now,
    selectedTaskId,
    draggingTaskId,
    reduceMotion,
    onSelectTask,
    onHoverTip,
    onDragStart,
    onDragEndSpoke,
    onDragFinish,
    onSunClick,
    onSunWellCapture,
    spokeByTask,
    finaleBurstActive,
    sunAbsorbSwellKey,
    celestialHue,
    finaleSunFractured,
    onSunPointerOver,
    onSunPointerOut,
    onSunPointerMove,
    onSunContextMenu,
  },
  ref,
) {
  const { camera, gl, size } = useThree()
  const planetMeshes = useRef(new Map<string, THREE.Mesh>())
  const sunMeshRef = useRef<THREE.Mesh>(null)
  const dragPointerDown = useRef<{ x: number; y: number } | null>(null)
  const suppressClickRef = useRef(false)
  const spinGroupRef = useRef<THREE.Group>(null)

  const n = Math.max(1, sortedTasks.length)
  const sunPad = sunPadForMaxSpoke(maxSpoke)

  useImperativeHandle(
    ref,
    () => ({
      getPlanetRect: (id: string) => {
        const mesh = planetMeshes.current.get(id)
        if (!mesh)
          return null
        const rect = gl.domElement.getBoundingClientRect()
        const center = getMeshWorldCenter(mesh)
        const r =
          (mesh.geometry as THREE.SphereGeometry).parameters.radius *
          mesh.scale.x
        return worldSphereToClientRect(
          center,
          r,
          camera,
          rect,
          size.width,
          size.height,
        )
      },
      getSunRect: () => {
        const mesh = sunMeshRef.current
        if (!mesh)
          return null
        const rect = gl.domElement.getBoundingClientRect()
        const center = getMeshWorldCenter(mesh)
        const r = SUN_RADIUS * mesh.scale.x
        return worldSphereToClientRect(
          center,
          r,
          camera,
          rect,
          size.width,
          size.height,
        )
      },
      getSpinRotationZ: () => spinGroupRef.current?.rotation.z ?? 0,
    }),
    [camera, gl.domElement, size.height, size.width],
  )

  const registerMesh = useCallback((id: string, m: THREE.Mesh | null) => {
    if (!m)
      planetMeshes.current.delete(id)
    else planetMeshes.current.set(id, m)
  }, [])

  useFrame((_, delta) => {
    const g = spinGroupRef.current
    if (!g)
      return
    const dt = Math.min(delta, 0.05)
    g.rotation.z -= IDLE_CONSTELLATION_SPIN_RAD_S * dt
  })

  const handlePlanetPointerDown = useCallback(
    (task: OrbitTask, e: ThreeEvent<PointerEvent>) => {
      e.stopPropagation()
      suppressClickRef.current = false
      dragPointerDown.current = { x: e.clientX, y: e.clientY }
      try {
        gl.domElement.setPointerCapture(e.pointerId)
      }
      catch {
        /* ignore */
      }
      onDragStart(task.id)
    },
    [gl.domElement, onDragStart],
  )

  const handlePlanetPointerMove = useCallback(
    (e: ThreeEvent<PointerEvent>) => {
      const down = dragPointerDown.current
      if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 8)
        suppressClickRef.current = true
    },
    [],
  )

  const handlePlanetPointerUp = useCallback(
    (task: OrbitTask, e: ThreeEvent<PointerEvent>) => {
      e.stopPropagation()
      dragPointerDown.current = null
      try {
        gl.domElement.releasePointerCapture(e.pointerId)
      }
      catch {
        /* ignore */
      }
      onDragEndSpoke(task, { x: e.clientX, y: e.clientY })
      onDragFinish()
    },
    [gl.domElement, onDragEndSpoke, onDragFinish],
  )

  const handlePlanetClick = useCallback(
    (taskId: string) => {
      if (!suppressClickRef.current)
        onSelectTask(taskId)
    },
    [onSelectTask],
  )

  return (
    <>
      <OrthographicCamera
        makeDefault
        left={-cw / 2}
        right={cw / 2}
        top={ch / 2}
        bottom={-ch / 2}
        near={0.1}
        far={200}
        position={[0, 0, 50]}
      />
      <ambientLight intensity={0.35} />
      <directionalLight position={[18, 28, 36]} intensity={1.15} />
      <directionalLight position={[-22, -12, 18]} intensity={0.45} color="#a5b4fc" />

      <group ref={spinGroupRef}>
        {sortedTasks.map((task, i) => (
          <TaskConstellationTracks
            key={`ribbon-${task.id}`}
            task={task}
            index={i}
            cx={cx}
            cy={cy}
            maxSpoke={maxSpoke}
            sunPad={sunPad}
            spokeAngleRad={
              spokeByTask[task.id] ?? spokeAngleRadians(i, n)
            }
            now={now}
            selectedTaskId={selectedTaskId}
            draggingTaskId={draggingTaskId}
            lightBurstTaskId={lightBurstTaskId}
            reduceMotion={reduceMotion}
            registerMesh={registerMesh}
            handlePlanetPointerDown={handlePlanetPointerDown}
            handlePlanetPointerMove={handlePlanetPointerMove}
            handlePlanetPointerUp={handlePlanetPointerUp}
            handlePlanetClick={handlePlanetClick}
            onHoverTip={onHoverTip}
            onSunWellCapture={onSunWellCapture}
            spinGroupRef={spinGroupRef}
          />
        ))}

        <SunDisc
          sunMeshRef={sunMeshRef}
          reduceMotion={reduceMotion}
          onSunClick={onSunClick}
          absorbSwellKey={sunAbsorbSwellKey}
          celestialHue={celestialHue}
          finaleFractured={finaleSunFractured}
          onSunPointerOver={onSunPointerOver}
          onSunPointerOut={onSunPointerOut}
          onSunPointerMove={onSunPointerMove}
          onSunContextMenu={onSunContextMenu}
        />

        <ConstellationFinaleBurst
          active={finaleBurstActive}
          reduceMotion={reduceMotion}
        />
      </group>

      {!reduceMotion ? (
        <EffectComposer multisampling={0}>
          <Bloom
            luminanceThreshold={0.01}
            mipmapBlur
            intensity={2.5}
            radius={0.5}
            blendFunction={BlendFunction.ALPHA}
          />
          <Vignette eskil={false} offset={0.5} darkness={0.5} />
        </EffectComposer>
      ) : null}
    </>
  )
})

export const ConstellationScene = forwardRef<
  ConstellationSceneHandle,
  ConstellationSceneProps
>(function ConstellationScene(props, ref) {
  return (
    <Canvas
      orthographic
      gl={{
        alpha: true,
        premultipliedAlpha: false,
        antialias: true,
        powerPreference: 'high-performance',
      }}
      style={{
        width: '100%',
        height: '100%',
        display: 'block',
        touchAction: 'none',
        overflow: 'hidden',
        background: 'transparent',
        backgroundColor: 'transparent',
      }}
      dpr={[1, 2]}
    >
      <SceneContent ref={ref} {...props} />
    </Canvas>
  )
})

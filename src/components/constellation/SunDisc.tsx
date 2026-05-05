import { useFrame } from '@react-three/fiber'
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type RefObject,
} from 'react'
import * as THREE from 'three'
import type { ThreeEvent } from '@react-three/fiber'
import { sunDiskTintHex } from '../../celestialHue'
import { expDampScalar } from '../../constellationMotion'

export const SUN_RADIUS = 32

/** Phase 20: matte sun — kept for any external readers; actual material uses 0. */
export const SUN_DISK_EMISSIVE_INTENSITY = 0 as const

function makeSunCoreGenesisTexture(): THREE.CanvasTexture {
  const size = 128
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')
  if (!ctx)
    throw new Error('2d context')
  const cx = size / 2
  const g = ctx.createRadialGradient(cx, cx, 0, cx, cx, cx * 0.98)
  g.addColorStop(0, 'rgba(255,255,255,1)')
  g.addColorStop(0.38, 'rgba(255,255,255,0.5)')
  g.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, size, size)
  const tex = new THREE.CanvasTexture(canvas)
  return tex
}

function makeSunCoronaGenesisTexture(tintHex: string): THREE.CanvasTexture {
  const size = 128
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')
  if (!ctx)
    throw new Error('2d context')
  const col = new THREE.Color(tintHex)
  const r = Math.floor(col.r * 255)
  const gCh = Math.floor(col.g * 255)
  const b = Math.floor(col.b * 255)
  const cx = size / 2
  const grd = ctx.createRadialGradient(cx, cx, 0, cx, cx, cx * 0.98)
  grd.addColorStop(0, `rgba(${r},${gCh},${b},1)`)
  grd.addColorStop(0.42, `rgba(${r},${gCh},${b},0.45)`)
  grd.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = grd
  ctx.fillRect(0, 0, size, size)
  const tex = new THREE.CanvasTexture(canvas)
  return tex
}

const ABSORB_SWELL_S = 0.3

/** Fractured sun silhouette during supernova peak — rocky icosahedral shards. */
function SunShatterCluster({ accentHue }: { accentHue: string }) {
  const rocks = useMemo(() => {
    const out: {
      x: number
      y: number
      z: number
      s: number
      d: 0 | 1
      rx: number
      ry: number
      rz: number
    }[] = []
    const rnd = (i: number) =>
      Math.sin(i * 127.1 + 311.7) * 43758.5453 -
      Math.floor(Math.sin(i * 127.1 + 311.7) * 43758.5453)
    const n = 14
    for (let i = 0; i < n; i++) {
      const ang = rnd(i) * Math.PI * 2
      const rad = SUN_RADIUS * (0.35 + rnd(i + 3) * 0.95)
      out.push({
        x: Math.cos(ang) * rad * 0.92,
        y: Math.sin(ang) * rad * 0.92,
        z: (rnd(i + 2) - 0.5) * SUN_RADIUS * 0.55,
        s: SUN_RADIUS * (0.12 + rnd(i + 5) * 0.11),
        d: rnd(i + 7) > 0.4 ? 1 : 0,
        rx: rnd(i + 1) * Math.PI * 2,
        ry: rnd(i + 4) * Math.PI * 2,
        rz: rnd(i + 8) * Math.PI * 2,
      })
    }
    return out
  }, [])
  const emissive = useMemo(() => new THREE.Color(accentHue), [accentHue])

  return (
    <group renderOrder={8}>
      {rocks.map((r, i) => (
        <mesh
          key={i}
          position={[r.x, r.y, r.z]}
          rotation={[r.rx, r.ry, r.rz]}
          raycast={() => null}
        >
          <icosahedronGeometry args={[r.s, r.d]} />
          <meshPhysicalMaterial
            color="#1e293b"
            emissive={emissive}
            emissiveIntensity={0.45}
            roughness={0.91}
            metalness={0.06}
            toneMapped
          />
        </mesh>
      ))}
    </group>
  )
}

export function SunDisc({
  sunMeshRef,
  reduceMotion,
  onSunClick,
  absorbSwellKey,
  celestialHue,
  finaleFractured,
  onSunPointerOver,
  onSunPointerOut,
  onSunPointerMove,
  onSunContextMenu,
}: {
  sunMeshRef: RefObject<THREE.Mesh | null>
  reduceMotion: boolean
  onSunClick: () => void
  absorbSwellKey: number
  celestialHue: string
  finaleFractured: boolean
  onSunPointerOver?: (e: ThreeEvent<PointerEvent>) => void
  onSunPointerOut?: (e: ThreeEvent<PointerEvent>) => void
  onSunPointerMove?: (e: ThreeEvent<PointerEvent>) => void
  onSunContextMenu?: (e: ThreeEvent<MouseEvent>) => void
}) {
  const matRef = useRef<THREE.MeshStandardMaterial>(null)
  const hoverScaleRef = useRef<THREE.Group>(null)
  const hoverAmt = useRef(0)
  const swellT0Ref = useRef<number | null>(null)
  const lastSwellKeyRef = useRef(0)
  const [hovered, setHovered] = useState(false)

  const diskTintHex = useMemo(() => sunDiskTintHex(celestialHue), [celestialHue])

  const genesisCoreMap = useMemo(() => makeSunCoreGenesisTexture(), [])
  const genesisCoronaMap = useMemo(
    () => makeSunCoronaGenesisTexture(diskTintHex),
    [diskTintHex],
  )

  useEffect(() => {
    if (reduceMotion)
      return
    if (absorbSwellKey > lastSwellKeyRef.current) {
      lastSwellKeyRef.current = absorbSwellKey
      swellT0Ref.current = performance.now() / 1000
    }
  }, [absorbSwellKey, reduceMotion])

  useEffect(() => {
    const m = matRef.current
    if (m && !finaleFractured) {
      m.color.set(diskTintHex)
      m.emissive.set('#000000')
      m.emissiveIntensity = 0
    }
  }, [diskTintHex, finaleFractured])

  const onOver = useCallback(
    (e: ThreeEvent<PointerEvent>) => {
      setHovered(true)
      onSunPointerOver?.(e)
    },
    [onSunPointerOver],
  )
  const onOut = useCallback(
    (e: ThreeEvent<PointerEvent>) => {
      setHovered(false)
      onSunPointerOut?.(e)
    },
    [onSunPointerOut],
  )

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05)
    hoverAmt.current = expDampScalar(
      hoverAmt.current,
      hovered ? 1 : 0,
      14,
      dt,
    )
    const h = hoverAmt.current
    let swellMul = 1
    if (!reduceMotion && absorbSwellKey > 0 && swellT0Ref.current != null) {
      const elapsed = performance.now() / 1000 - swellT0Ref.current
      if (elapsed < ABSORB_SWELL_S)
        swellMul = 1 + 0.2 * Math.sin((elapsed / ABSORB_SWELL_S) * Math.PI)
    }
    hoverScaleRef.current?.scale.setScalar((1 + 0.12 * h) * swellMul)
  })

  const coronaScale = SUN_RADIUS * 6
  const coreScale = SUN_RADIUS * 3
  const coronaOpacity = reduceMotion ? 0.14 : 0.3
  const coreOpacity = reduceMotion ? 0.42 : 0.8

  return (
    <group>
      <group ref={hoverScaleRef}>
        {!finaleFractured ? (
          <>
            <sprite
              position={[0, 0, -0.72]}
              scale={[coronaScale, coronaScale, 1]}
              renderOrder={-3}
              raycast={() => null}
            >
              <spriteMaterial
                map={genesisCoronaMap}
                color="#ffffff"
                transparent
                opacity={coronaOpacity}
                depthWrite={false}
                toneMapped={false}
                blending={THREE.AdditiveBlending}
              />
            </sprite>
            <sprite
              position={[0, 0, -0.66]}
              scale={[coreScale, coreScale, 1]}
              renderOrder={-2}
              raycast={() => null}
            >
              <spriteMaterial
                map={genesisCoreMap}
                color="#ffffff"
                transparent
                opacity={coreOpacity}
                depthWrite={false}
                toneMapped={false}
                blending={THREE.AdditiveBlending}
              />
            </sprite>
          </>
        ) : null}
        {finaleFractured ? (
          <>
            <mesh
              ref={sunMeshRef}
              position={[0, 0, 0.02]}
              onPointerOver={onOver}
              onPointerOut={onOut}
              onPointerMove={onSunPointerMove}
              onContextMenu={(e) => {
                e.stopPropagation()
                onSunContextMenu?.(e)
              }}
              onClick={(e) => {
                e.stopPropagation()
                onSunClick()
              }}
            >
              <sphereGeometry args={[SUN_RADIUS, 32, 32]} />
              <meshBasicMaterial transparent opacity={0} depthWrite={false} />
            </mesh>
            <SunShatterCluster accentHue={celestialHue} />
          </>
        ) : (
          <mesh
            ref={sunMeshRef}
            position={[0, 0, 0.02]}
            onPointerOver={onOver}
            onPointerOut={onOut}
            onPointerMove={onSunPointerMove}
            onContextMenu={(e) => {
              e.stopPropagation()
              onSunContextMenu?.(e)
            }}
            onClick={(e) => {
              e.stopPropagation()
              onSunClick()
            }}
          >
            <sphereGeometry args={[SUN_RADIUS, 48, 48]} />
            <meshStandardMaterial
              ref={matRef}
              color={diskTintHex}
              roughness={0.42}
              metalness={0.1}
              emissive="#000000"
              emissiveIntensity={0}
              toneMapped
            />
          </mesh>
        )}
      </group>
    </group>
  )
}

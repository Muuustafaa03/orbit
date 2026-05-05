import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import * as THREE from 'three'

/** Mid-direction between two tip angles (unit-vector bisector in XY). */
function midDirection(a: number, b: number): number {
  const ax = Math.cos(a)
  const ay = Math.sin(a)
  const bx = Math.cos(b)
  const by = Math.sin(b)
  const mx = ax + bx
  const my = ay + by
  return Math.atan2(my, mx)
}

/**
 * Slay-the-Spire-style 4-point star: cardinal tips, concave valleys on diagonals.
 */
function buildConcaveCornerStarShape(outer = 1, inner = 0.36): THREE.Shape {
  const shape = new THREE.Shape()
  const tipAngles = [Math.PI / 2, 0, -Math.PI / 2, Math.PI] as const
  for (let i = 0; i < 4; i++) {
    const nt = (i + 1) % 4
    const at = tipAngles[i]!
    const atn = tipAngles[nt]!
    const av = midDirection(at, atn)

    const tx = Math.cos(at) * outer
    const ty = Math.sin(at) * outer
    const xtn = Math.cos(atn) * outer
    const ytn = Math.sin(atn) * outer
    const vx = Math.cos(av) * inner
    const vy = Math.sin(av) * inner

    if (i === 0)
      shape.moveTo(tx, ty)

    const c1x = tx * 0.22 + vx * 0.78
    const c1y = ty * 0.22 + vy * 0.78
    shape.quadraticCurveTo(c1x, c1y, vx, vy)

    const c2x = xtn * 0.22 + vx * 0.78
    const c2y = ytn * 0.22 + vy * 0.78
    shape.quadraticCurveTo(c2x, c2y, xtn, ytn)
  }
  shape.closePath()
  return shape
}

const STAR_EXTRUDE = {
  depth: 0.42,
  bevelEnabled: true,
  bevelThickness: 0.075,
  bevelSize: 0.065,
  bevelSegments: 2,
}

/** Canvas path matching `buildConcaveCornerStarShape` (Y flipped for canvas coords). */
function traceConcaveStarPath(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerPx: number,
) {
  const inner = 0.36
  const tipAngles = [Math.PI / 2, 0, -Math.PI / 2, Math.PI] as const
  for (let i = 0; i < 4; i++) {
    const nt = (i + 1) % 4
    const at = tipAngles[i]!
    const atn = tipAngles[nt]!
    const av = midDirection(at, atn)
    const tx = Math.cos(at) * outerPx
    const ty = Math.sin(at) * outerPx
    const xtn = Math.cos(atn) * outerPx
    const ytn = Math.sin(atn) * outerPx
    const vx = Math.cos(av) * inner * outerPx
    const vy = Math.sin(av) * inner * outerPx
    const c1x = tx * 0.22 + vx * 0.78
    const c1y = ty * 0.22 + vy * 0.78
    const c2x = xtn * 0.22 + vx * 0.78
    const c2y = ytn * 0.22 + vy * 0.78
    if (i === 0)
      ctx.moveTo(cx + tx, cy - ty)
    ctx.quadraticCurveTo(cx + c1x, cy - c1y, cx + vx, cy - vy)
    ctx.quadraticCurveTo(cx + c2x, cy - c2y, cx + xtn, cy - ytn)
  }
  ctx.closePath()
}

function makeStsStarGlowTexture(kind: 'inner' | 'outer'): THREE.CanvasTexture {
  const size = 256
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')
  if (!ctx)
    throw new Error('2d context')
  const cx = size / 2
  const cy = size / 2
  const maxR = size * 0.4
  ctx.save()
  traceConcaveStarPath(ctx, cx, cy, maxR)
  ctx.clip()
  const falloff = kind === 'inner' ? size * 0.36 : size * 0.49
  const grd = ctx.createRadialGradient(cx, cy, 0, cx, cy, falloff)
  if (kind === 'inner') {
    grd.addColorStop(0, 'rgba(255,255,255,1)')
    grd.addColorStop(0.42, 'rgba(255,255,255,0.28)')
    grd.addColorStop(1, 'rgba(255,255,255,0)')
  }
  else {
    grd.addColorStop(0, 'rgba(255,255,255,0.55)')
    grd.addColorStop(0.5, 'rgba(255,255,255,0.1)')
    grd.addColorStop(1, 'rgba(255,255,255,0)')
  }
  ctx.fillStyle = grd
  ctx.fillRect(0, 0, size, size)
  ctx.restore()
  return new THREE.CanvasTexture(canvas)
}

/**
 * Workflow marker on the spoke — tint identifies ring (not planet due date).
 * Layered additive glow (Phase 17) + extruded mesh.
 */
export function ConstellationMarkerStar({
  position,
  tint,
  phase,
  reduceMotion,
}: {
  position: [number, number, number]
  tint: string
  phase: number
  reduceMotion: boolean
}) {
  const groupRef = useRef<THREE.Group>(null)
  const coreR = 7.2 * 0.75
  const starShape = useMemo(() => buildConcaveCornerStarShape(1, 0.36), [])
  const starGeo = useMemo(
    () => new THREE.ExtrudeGeometry(starShape, STAR_EXTRUDE),
    [starShape],
  )
  const glowInnerMap = useMemo(() => makeStsStarGlowTexture('inner'), [])
  const glowOuterMap = useMemo(() => makeStsStarGlowTexture('outer'), [])
  const innerGlowD = coreR * 2 * 1.1
  const outerGlowD = coreR * 2 * 2.5
  const innerOpacity = reduceMotion ? 0.22 : 0.4
  const outerOpacity = reduceMotion ? 0.04 : 0.08

  useFrame((s) => {
    const g = groupRef.current
    if (!g)
      return
    const pulse = reduceMotion
      ? 1
      : 0.97 +
        0.03 * Math.sin(s.clock.elapsedTime * 2.2 + phase) +
        0.02 * Math.sin(s.clock.elapsedTime * 3.4 + phase * 1.2)
    g.scale.setScalar(pulse)
  })

  return (
    <group ref={groupRef} position={position}>
      <sprite
        position={[0, 0, -0.2]}
        scale={[outerGlowD, outerGlowD, 1]}
        renderOrder={4}
        raycast={() => null}
      >
        <spriteMaterial
          map={glowOuterMap}
          color={tint}
          transparent
          opacity={outerOpacity}
          depthWrite={false}
          toneMapped={false}
          blending={THREE.AdditiveBlending}
        />
      </sprite>
      <sprite
        position={[0, 0, -0.12]}
        scale={[innerGlowD, innerGlowD, 1]}
        renderOrder={5}
        raycast={() => null}
      >
        <spriteMaterial
          map={glowInnerMap}
          color={tint}
          transparent
          opacity={innerOpacity}
          depthWrite={false}
          toneMapped={false}
          blending={THREE.AdditiveBlending}
        />
      </sprite>
      <mesh
        raycast={() => null}
        geometry={starGeo}
        scale={[coreR, coreR, 1]}
        renderOrder={6}
      >
        <meshStandardMaterial
          color={tint}
          emissive={tint}
          emissiveIntensity={reduceMotion ? 0.35 : 0.85}
          roughness={0.42}
          metalness={0.08}
          toneMapped={false}
        />
      </mesh>
    </group>
  )
}

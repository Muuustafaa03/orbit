import { Canvas, useFrame } from '@react-three/fiber'
import { OrthographicCamera } from '@react-three/drei'
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'
import * as THREE from 'three'

const STAR_COUNT = 3200

const ParallaxContext = createContext<{
  norm: React.MutableRefObject<THREE.Vector2>
  world: React.MutableRefObject<THREE.Vector2>
} | null>(null)

function buildGalaxyStars(width: number, height: number) {
  const pos = new Float32Array(STAR_COUNT * 3)
  const ph = new Float32Array(STAR_COUNT)
  const depthMin = 14
  const depthMax = 140
  const hw = width * 0.55
  const hh = height * 0.55
  for (let i = 0; i < STAR_COUNT; i++) {
    pos[i * 3] = (Math.random() - 0.5) * hw * 2
    pos[i * 3 + 1] = (Math.random() - 0.5) * hh * 2
    const dz = depthMin + Math.random() * (depthMax - depthMin)
    pos[i * 3 + 2] = -dz
    ph[i] = Math.random() * Math.PI * 2
  }
  return { positions: pos, phases: ph }
}

function GalaxyStarsInner({
  width,
  height,
  reduceMotion,
  warpStrength,
}: {
  width: number
  height: number
  reduceMotion: boolean
  warpStrength: number
}) {
  const ref = useRef<THREE.Points>(null)
  const ctx = useContext(ParallaxContext)
  const [{ positions, phases }] = useState(() =>
    buildGalaxyStars(width, height),
  )

  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uTwinkleAmp: { value: reduceMotion ? 0.03 : 0.13 },
      uPointerWorld: { value: new THREE.Vector2(0, 0) },
      uGlowRadius: { value: 100 },
      uWarpStrength: { value: 0 },
    }),
    [reduceMotion],
  )

  const vertexShader = `
    attribute float aPhase;
    uniform float uTime;
    uniform float uTwinkleAmp;
    uniform vec2 uPointerWorld;
    uniform float uGlowRadius;
    uniform float uWarpStrength;
    varying float vAlpha;
    varying float vCursorBoost;
    void main() {
      vec2 dCursor = position.xy - uPointerWorld.xy;
      float distC = length(dCursor);
      vCursorBoost = 1.0 - smoothstep(uGlowRadius * 0.82, uGlowRadius * 1.08, distC);
      float twLocal = uTwinkleAmp * (0.22 + 0.78 * vCursorBoost);
      float tw = sin(uTime * 1.65 + aPhase) * twLocal + (1.0 - twLocal * 0.45);
      vAlpha = clamp(tw, 0.22, 1.0);
      vec3 pos = position;
      vec2 xy = pos.xy;
      float r = length(xy) + 0.5;
      vec2 radial = xy / r;
      float depthW = 1.0 + abs(pos.z) * 0.014;
      pos.xy += radial * uWarpStrength * (42.0 + r * 0.35) * 0.18 * depthW;
      vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
      float twinkleScale = 0.72 + 0.42 * vCursorBoost;
      gl_PointSize = (56.0 + 36.0 * tw * twinkleScale) / max(-mvPosition.z, 0.001);
      gl_Position = projectionMatrix * mvPosition;
    }
  `
  const fragmentShader = `
    varying float vAlpha;
    varying float vCursorBoost;
    void main() {
      vec2 c = gl_PointCoord - vec2(0.5);
      float d = dot(c, c);
      if (d > 0.22) discard;
      float rim = smoothstep(0.22, 0.0, d);
      float bright = 0.52 + 0.48 * vCursorBoost;
      gl_FragColor = vec4(0.9 * bright, 0.94 * bright, 1.0, rim * vAlpha * 0.72);
    }
  `

  useFrame((state) => {
    const mat = ref.current?.material as THREE.ShaderMaterial | undefined
    const t = state.clock.elapsedTime
    if (mat?.uniforms?.uTime)
      mat.uniforms.uTime.value = t
    if (ctx && mat?.uniforms?.uPointerWorld)
      mat.uniforms.uPointerWorld.value.copy(ctx.world.current)
    if (mat?.uniforms?.uGlowRadius)
      mat.uniforms.uGlowRadius.value =
        100 * (width / Math.max(1, window.innerWidth))
    if (mat?.uniforms?.uWarpStrength)
      mat.uniforms.uWarpStrength.value = reduceMotion ? 0 : warpStrength
  })

  return (
    <points ref={ref} frustumCulled={false}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
        <bufferAttribute attach="attributes-aPhase" args={[phases, 1]} />
      </bufferGeometry>
      <shaderMaterial
        uniforms={uniforms}
        vertexShader={vertexShader}
        fragmentShader={fragmentShader}
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  )
}

function GalaxyScene({
  width,
  height,
  reduceMotion,
  warpStrength,
}: {
  width: number
  height: number
  reduceMotion: boolean
  warpStrength: number
}) {
  return (
    <>
      <OrthographicCamera
        makeDefault
        left={-width / 2}
        right={width / 2}
        top={height / 2}
        bottom={-height / 2}
        near={0.1}
        far={400}
        position={[0, 0, 80]}
      />
      <GalaxyStarsInner
        key={`g-${width}-${height}`}
        width={width}
        height={height}
        reduceMotion={reduceMotion}
        warpStrength={warpStrength}
      />
    </>
  )
}

export function GalacticStarfield({
  reduceMotion,
  warpStrength = 0,
}: {
  reduceMotion: boolean
  /** 0–1: radial “gravity well” distortion during supernova finale */
  warpStrength?: number
}) {
  const [dims, setDims] = useState(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 1024,
    h: typeof window !== 'undefined' ? window.innerHeight : 768,
  }))
  const mouseNormRef = useRef(new THREE.Vector2(0, 0))
  const mouseWorldRef = useRef(new THREE.Vector2(0, 0))

  const onResize = useCallback(() => {
    setDims({ w: window.innerWidth, h: window.innerHeight })
  }, [])

  useEffect(() => {
    window.addEventListener('resize', onResize)
    const onMove = (e: MouseEvent) => {
      const nx = (e.clientX / window.innerWidth) * 2 - 1
      const ny = -((e.clientY / window.innerHeight) * 2 - 1)
      mouseNormRef.current.set(nx, ny)
      mouseWorldRef.current.set(
        (e.clientX / window.innerWidth - 0.5) * dims.w,
        -(e.clientY / window.innerHeight - 0.5) * dims.h,
      )
    }
    window.addEventListener('mousemove', onMove, { passive: true })
    return () => {
      window.removeEventListener('resize', onResize)
      window.removeEventListener('mousemove', onMove)
    }
  }, [onResize, dims.w, dims.h])

  const parallaxValue = useMemo(
    () => ({ norm: mouseNormRef, world: mouseWorldRef }),
    [],
  )

  return (
    <ParallaxContext.Provider value={parallaxValue}>
      <div className="galactic-starfield-layer" aria-hidden>
        <Canvas
          orthographic
          gl={{
            alpha: true,
            antialias: true,
            powerPreference: 'high-performance',
          }}
          style={{
            width: '100%',
            height: '100%',
            display: 'block',
            background: 'transparent',
            backgroundColor: 'transparent',
          }}
          dpr={[1, 2]}
        >
          <GalaxyScene
            width={dims.w}
            height={dims.h}
            reduceMotion={reduceMotion}
            warpStrength={warpStrength}
          />
        </Canvas>
      </div>
    </ParallaxContext.Provider>
  )
}

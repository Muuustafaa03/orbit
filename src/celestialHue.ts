import * as THREE from 'three'

/** Astronomical accents for project sun + flares (persisted per workspace). */
export const CELESTIAL_HUES = [
  '#22d3ee', // cyan
  '#fbbf24', // amber
  '#dc2626', // deep red
  '#a855f7', // violet
] as const

/** Deterministic hue from workspace id, or random when no seed. */
export function pickCelestialHue(seed?: string): string {
  if (seed && seed.length > 0) {
    let h = 0
    for (let i = 0; i < seed.length; i++)
      h = (h + seed.charCodeAt(i) * (i + 13)) % CELESTIAL_HUES.length
    return CELESTIAL_HUES[h]!
  }
  return CELESTIAL_HUES[
    Math.floor(Math.random() * CELESTIAL_HUES.length)
  ]!
}

/** Two flare arc colors derived from the project accent (hot limb + cooler companion). */
export function flareColorPair(accentHex: string): [string, string] {
  const c = new THREE.Color(accentHex)
  const hot = c.clone().offsetHSL(0.02, 0.12, 0.08)
  const cool = c.clone().offsetHSL(-0.03, -0.08, 0.15)
  return [`#${hot.getHexString()}`, `#${cool.getHexString()}`]
}

/** Sun disk base — bright “pearl” read: very light neutral with a hint of accent. */
export function sunDiskTintHex(accentHex: string): string {
  const c = new THREE.Color(accentHex)
  c.lerp(new THREE.Color('#ffffff'), 0.72)
  return `#${c.getHexString()}`
}

/** Halo texture / sprite tint: extra saturation for luminous rim. */
export function sunHaloVividHex(accentHex: string): string {
  const c = new THREE.Color(accentHex)
  c.offsetHSL(0, 0.26, 0.06)
  return `#${c.getHexString()}`
}

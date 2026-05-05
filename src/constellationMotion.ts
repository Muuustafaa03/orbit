import * as THREE from 'three'

/** ~0.8s spoke redistribution after absorb (`exp` damp). */
export const SPOKE_ANGLE_DAMP_LAMBDA = 4.75

export function expDampScalar(
  current: number,
  target: number,
  lambda: number,
  delta: number,
): number {
  const t = 1 - Math.exp(-lambda * delta)
  return THREE.MathUtils.lerp(current, target, t)
}

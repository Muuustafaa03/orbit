import {
  RADIUS_BY_STATUS,
  STATUS_RING_ORDER,
  type TaskStatus,
} from './mockData'

const MAX_BASE_R = Math.max(...Object.values(RADIUS_BY_STATUS))

/**
 * Fraction of the canopy **radius** (center → circular edge) for the outermost
 * workflow ring. Keep well under 1 so the outer ring stays inside the circular clip.
 */
export const CONSTELLATION_SPOKE_FRAC = 0.88

/** Keeps the outer star center inside the circular canopy (half planet diameter). */
export const CONSTELLATION_PLANET_INSET_PX = 14

/** Distance from sun center for this workflow stop (closer to sun = closer to done). */
export function distanceForStatus(status: TaskStatus, maxSpokePx: number): number {
  return (RADIUS_BY_STATUS[status] / MAX_BASE_R) * maxSpokePx
}

/** Evenly distribute tasks around the sun; first spoke points upward (−90°). */
export function spokeAngleRadians(taskIndex: number, totalTasks: number): number {
  if (totalTasks <= 0) return -Math.PI / 2
  return -Math.PI / 2 + (2 * Math.PI * taskIndex) / totalTasks
}

export function starCenterFromSun(
  cx: number,
  cy: number,
  angleRad: number,
  distancePx: number,
): { x: number; y: number } {
  return {
    x: cx + distancePx * Math.cos(angleRad),
    y: cy + distancePx * Math.sin(angleRad),
  }
}

/** Signed distance from sun along the spoke direction (projection of pointer − sun). */
export function distanceAlongSpoke(
  sunCx: number,
  sunCy: number,
  angleRad: number,
  clientX: number,
  clientY: number,
): number {
  const ux = Math.cos(angleRad)
  const uy = Math.sin(angleRad)
  const vx = clientX - sunCx
  const vy = clientY - sunCy
  return vx * ux + vy * uy
}

/** Pick the workflow stop whose ring distance best matches the projected distance. */
export function nearestStatusFromSpokeDistance(
  projectedDistPx: number,
  maxSpokePx: number,
): TaskStatus {
  let best: TaskStatus = STATUS_RING_ORDER[0]!
  let bestErr = Infinity
  for (const s of STATUS_RING_ORDER) {
    const r = distanceForStatus(s, maxSpokePx)
    const err = Math.abs(projectedDistPx - r)
    if (err < bestErr) {
      bestErr = err
      best = s
    }
  }
  return best
}

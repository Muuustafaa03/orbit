import * as THREE from 'three'
import { distanceForStatus } from '../../constellationLayout'
import { layoutPixelToWorld } from '../../constellationWorld'
import type { TaskStatus } from '../../mockData'

export function sunPadForMaxSpoke(maxSpoke: number): number {
  return Math.min(56, maxSpoke * 0.12)
}

/** Index of outer cap vertex (beyond `not_started`) along the radial spoke */
export const SPOKE_OUTER_CAP_INDEX = 4 as const

/**
 * Workflow layout: pure radial spoke from project center `(cx,cy)` at `angle`.
 * Points: sun pad rim → workflow rings → outer cap — collinear (no zigzag bends).
 */
export function buildJointControlPointsWorld(
  _taskId: string,
  cx: number,
  cy: number,
  angle: number,
  maxSpoke: number,
  sunPad: number,
): THREE.Vector3[] {
  void _taskId
  /** Phase 15: locked — `1.0` keeps spokes tight (no radial stretch). */
  const ringScale = 1.0
  const extra = maxSpoke * 0.04 * ringScale
  const rEnd = distanceForStatus('not_started', maxSpoke) * ringScale

  const r0 = sunPad
  const span = Math.max(0, rEnd - r0)
  const step = span / 3
  /** Equal radial segments: Sun rim → In Review → In Dev → Not Started */
  const radiiPx = [
    r0,
    r0 + step,
    r0 + 2 * step,
    rEnd,
    rEnd + extra,
  ]

  const pts: THREE.Vector3[] = []
  for (let i = 0; i < radiiPx.length; i++) {
    const r = radiiPx[i]!
    const px = cx + Math.cos(angle) * r
    const py = cy + Math.sin(angle) * r
    pts.push(new THREE.Vector3(...layoutPixelToWorld(px, py, cx, cy)))
  }
  return pts
}

/** Workflow joints on the radial line (indices 1–3): in_review, in_development, not_started. */
const WORKFLOW_JOINT_INDEX: Record<TaskStatus, number> = {
  in_review: 1,
  in_development: 2,
  not_started: 3,
}

export function workflowJointWorld(
  controls: THREE.Vector3[],
  status: TaskStatus,
): THREE.Vector3 {
  const idx = WORKFLOW_JOINT_INDEX[status]
  const p = controls[idx]
  return p ? p.clone() : controls[0]!.clone()
}

/**
 * Straight drag path from sun `(0,0,0)` to outer cap (`not_started` + padding).
 * Keeps snapping & sun-well capture on one segment passing through workflow radii as projection.
 */
export function buildDragPolylineWithExit(controls: THREE.Vector3[]): THREE.Vector3[] {
  const origin = new THREE.Vector3(0, 0, 0)
  const outer = controls[SPOKE_OUTER_CAP_INDEX]?.clone()
  const cap = outer ?? controls[controls.length - 1]!.clone()
  return [origin, cap]
}

const POLY_SAMPLES = 24

/** Closest point on polyline (XY), uniform sampling along segments. */
export function closestPointOnPolylineXY(
  points: THREE.Vector3[],
  p: THREE.Vector3,
  out: THREE.Vector3,
): THREE.Vector3 {
  if (points.length === 0) {
    out.set(0, 0, 0)
    return out
  }
  if (points.length === 1) {
    out.copy(points[0]!)
    return out
  }
  let bestD = Infinity
  const a = new THREE.Vector3()
  const b = new THREE.Vector3()
  const edge = new THREE.Vector3()
  for (let seg = 0; seg < points.length - 1; seg++) {
    a.copy(points[seg]!)
    b.copy(points[seg + 1]!)
    const segLen = Math.hypot(b.x - a.x, b.y - a.y)
    const steps = Math.max(
      1,
      Math.ceil((segLen / 8) * POLY_SAMPLES * 0.02),
    )
    for (let s = 0; s <= steps; s++) {
      const t = s / steps
      edge.lerpVectors(a, b, t)
      const dx = edge.x - p.x
      const dy = edge.y - p.y
      const d = dx * dx + dy * dy
      if (d < bestD) {
        bestD = d
        out.copy(edge)
      }
    }
  }
  return out
}

/**
 * Pick workflow status whose joint vertex is closest to (wx, wy) on the play plane.
 * Call with **`buildJointControlPointsWorld` for a single task** so candidates are constellation-locked (no cross-spoke markers).
 */
export function nearestWorkflowStatusFromWorld(
  controls: THREE.Vector3[],
  wx: number,
  wy: number,
): TaskStatus {
  const candidates: TaskStatus[] = [
    'in_review',
    'in_development',
    'not_started',
  ]
  let best: TaskStatus = 'not_started'
  let bestD = Infinity
  const p = new THREE.Vector3(wx, wy, 0)
  for (const st of candidates) {
    const j = controls[WORKFLOW_JOINT_INDEX[st]]
    if (!j)
      continue
    const dx = j.x - p.x
    const dy = j.y - p.y
    const d = dx * dx + dy * dy
    if (d < bestD) {
      bestD = d
      best = st
    }
  }
  return best
}

/** If release is within `magnetRadius` (world XY) of a workflow joint, snap to that joint; else nearest-world. */
export function nearestWorkflowStatusWithMagnet(
  controls: THREE.Vector3[],
  wx: number,
  wy: number,
  magnetRadius: number,
): TaskStatus {
  const p = new THREE.Vector3(wx, wy, 0)
  const candidates: TaskStatus[] = [
    'in_review',
    'in_development',
    'not_started',
  ]
  let bestMagnet: { st: TaskStatus; d: number } | null = null
  for (const st of candidates) {
    const j = controls[WORKFLOW_JOINT_INDEX[st]]
    if (!j)
      continue
    const d = Math.hypot(j.x - p.x, j.y - p.y)
    if (d <= magnetRadius && (!bestMagnet || d < bestMagnet.d))
      bestMagnet = { st, d }
  }
  if (bestMagnet)
    return bestMagnet.st
  return nearestWorkflowStatusFromWorld(controls, wx, wy)
}

/** Max distance from release point to closest joint (world XY) for strict snap. */
export function workflowStrictSnapRadiusWorld(
  controls: THREE.Vector3[],
): number {
  const j1 = controls[WORKFLOW_JOINT_INDEX.in_review]
  const j2 = controls[WORKFLOW_JOINT_INDEX.in_development]
  const j3 = controls[WORKFLOW_JOINT_INDEX.not_started]
  let step = 40
  if (j1 && j2) {
    step = Math.max(
      step,
      Math.hypot(j2.x - j1.x, j2.y - j1.y),
    )
  }
  if (j2 && j3) {
    step = Math.max(
      step,
      Math.hypot(j3.x - j2.x, j3.y - j2.y),
    )
  }
  /** Phase 21: slightly wider so release near a marker “magnetizes” more reliably. */
  return step * 1.16
}

/**
 * Phase 16: snap only to the nearest workflow joint if within `maxWorld`;
 * otherwise keep `currentStatus` so the planet returns to its prior ring (no floating in-between states).
 */
export function strictNearestWorkflowStatus(
  controls: THREE.Vector3[],
  wx: number,
  wy: number,
  maxWorld: number,
  currentStatus: TaskStatus,
): TaskStatus {
  const p = new THREE.Vector3(wx, wy, 0)
  const candidates: TaskStatus[] = [
    'in_review',
    'in_development',
    'not_started',
  ]
  let bestSt: TaskStatus = currentStatus
  let bestD = Infinity
  for (const st of candidates) {
    const j = controls[WORKFLOW_JOINT_INDEX[st]]
    if (!j)
      continue
    const d = Math.hypot(j.x - p.x, j.y - p.y)
    if (d < bestD) {
      bestD = d
      bestSt = st
    }
  }
  if (bestD <= maxWorld)
    return bestSt
  return currentStatus
}

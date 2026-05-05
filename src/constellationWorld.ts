import type { Camera, Object3D } from 'three'
import { Vector3 } from 'three'

/** Map layout pixel (top-left origin, Y down) to Three.js world (center origin, Y up), Z=0 plane. */
export function layoutPixelToWorld(
  px: number,
  py: number,
  cx: number,
  cy: number,
  z = 0,
): [number, number, number] {
  return [px - cx, -(py - cy), z]
}

/**
 * Inverse of rotating the spin-group’s children around Z by `spinRZ`.
 * Maps world XY on z=0 back into layout / polyline space used by joints.
 */
export function worldPlaneXYToSpinLocalXY(
  wx: number,
  wy: number,
  spinRZ: number,
): { x: number; y: number } {
  const c = Math.cos(spinRZ)
  const s = Math.sin(spinRZ)
  return {
    x: wx * c + wy * s,
    y: -wx * s + wy * c,
  }
}

/** Inverse of layoutPixelToWorld for the Z=0 plane. */
export function worldToLayoutPixel(
  wx: number,
  wy: number,
  cx: number,
  cy: number,
): { x: number; y: number } {
  return { x: wx + cx, y: -wy + cy }
}

/** Project world point to client coordinates (pixels) for the given canvas element rect. */
export function worldToClient(
  v: Vector3,
  camera: Camera,
  rect: DOMRect,
  canvasWidth: number,
  canvasHeight: number,
): { x: number; y: number } {
  const p = v.clone().project(camera)
  const x = rect.left + (p.x * 0.5 + 0.5) * canvasWidth
  const y = rect.top + (-p.y * 0.5 + 0.5) * canvasHeight
  return { x, y }
}

/** Approximate screen-space radius (px) of a sphere in world units at position (uses vertical span). */
export function sphereRadiusPxWorld(
  worldRadius: number,
  camera: Camera,
  canvasHeight: number,
): number {
  const a = new Vector3(0, worldRadius, 0).project(camera)
  const b = new Vector3(0, 0, 0).project(camera)
  const ndcH = Math.abs(a.y - b.y)
  return (ndcH * 0.5) * canvasHeight
}

export function worldSphereToClientRect(
  center: Vector3,
  worldRadius: number,
  camera: Camera,
  rect: DOMRect,
  canvasWidth: number,
  canvasHeight: number,
): DOMRect {
  const c = worldToClient(center, camera, rect, canvasWidth, canvasHeight)
  const r = sphereRadiusPxWorld(worldRadius, camera, canvasHeight)
  const size = r * 2
  return new DOMRect(c.x - r, c.y - r, size, size)
}

export function getMeshWorldCenter(mesh: Object3D): Vector3 {
  const v = new Vector3()
  mesh.updateWorldMatrix(true, false)
  mesh.getWorldPosition(v)
  return v
}

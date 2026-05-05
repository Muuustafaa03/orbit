import type { Priority } from '../../mockData'

/** Screen pixel diameter (non-spatial UI, absorb flight, etc.). */
export function planetDiameter(priority: Priority): number {
  switch (priority) {
    case 'P0':
      return 26
    case 'P1':
      return 22
    case 'P2':
      return 18
    default:
      return 22
  }
}

export function planetRadius3d(priority: Priority): number {
  return planetDiameter(priority) / 2
}

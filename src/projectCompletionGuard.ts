/** Prevents SolarSystem “last task vanished” bloom when clearing via modal bulk-complete (finale archives instead). */

let suppressEmptyOrbitCelebrationOnce = false

export function suppressNextAutomaticEmptyOrbitCelebration(): void {
  suppressEmptyOrbitCelebrationOnce = true
}

export function consumeAutomaticEmptyOrbitCelebrationSuppress(): boolean {
  if (!suppressEmptyOrbitCelebrationOnce)
    return false
  suppressEmptyOrbitCelebrationOnce = false
  return true
}

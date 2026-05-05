/** Phase 20: deadline-driven planet look; calendar-day delta (due midnight vs today local start). */
export type TaskDeadlineVisuals = {
  color: string
  /** Calendar days in [0,2]: urgent band — subtle shake on the planet. */
  isShaking: boolean
}

/**
 * Deadline-only appearance for planets: no `task.status` in color logic.
 * >7d blue · 3–7d yellow · <3d (not overdue) red + shake · overdue neutral gray (readable, low bloom).
 */
export function getTaskDeadlineVisuals(
  task: { dueDate: string },
  now: Date,
): TaskDeadlineVisuals {
  const dayD = daysUntilDueCalendar(task.dueDate, now)
  if (dayD < 0)
    return { color: '#94a3b8', isShaking: false }
  if (dayD > 7)
    return { color: '#00d4ff', isShaking: false }
  if (dayD >= 3)
    return { color: '#ffcc00', isShaking: false }
  return { color: '#ff4d4d', isShaking: true }
}

export function daysUntilDueCalendar(dueISO: string, now: Date): number {
  const due = startOfDay(new Date(dueISO + 'T12:00:00'))
  const t0 = startOfDay(now).getTime()
  return (due.getTime() - t0) / 86_400_000
}

export function formatDuePhrase(dueISO: string, now = new Date()): string {
  const d = Math.round(daysUntilDueCalendar(dueISO, now))
  if (d < 0) return `Overdue by ${Math.abs(d)} day${Math.abs(d) === 1 ? '' : 's'}`
  if (d === 0) return 'Due today'
  if (d === 1) return 'Due tomorrow'
  return `Due in ${d} days`
}

export type UrgencyTone = 'on-track' | 'soon' | 'overdue'

export function urgencyFromDue(dueISO: string, now = new Date()): UrgencyTone {
  const d = daysUntilDueCalendar(dueISO, now)
  if (d < 0) return 'overdue'
  if (d <= 14) return 'soon'
  return 'on-track'
}

/** Star-only lifecycle on the canvas (orthogonal to spoke priority color). */
export type DueLifecycle =
  | 'calm'
  | 'warming'
  | 'week'
  | 'ring_stress'
  | 'final_hours'
  | 'overdue'

export function lifecycleFromDue(dueISO: string, now = new Date()): DueLifecycle {
  const d = daysUntilDueCalendar(dueISO, now)
  if (d < 0) return 'overdue'
  if (d <= 1) return 'final_hours'
  if (d <= 3) return 'ring_stress'
  if (d <= 7) return 'week'
  if (d <= 14) return 'warming'
  return 'calm'
}

function startOfDay(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate())
}

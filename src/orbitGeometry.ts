import { RADIUS_BY_STATUS, type TaskStatus } from './mockData'

/** Clockwise sprint along orbit: bottom (cycle start landmark) toward top (due landmark). */
export function deadlineAngleDegrees(
  startISO: string,
  dueISO: string,
  now: Date,
): number {
  const start = isoAtNoon(startISO).getTime()
  const due = isoAtNoon(dueISO).getTime()
  const t = now.getTime()
  if (!Number.isFinite(start) || !Number.isFinite(due) || due <= start)
    return -90
  const u = Math.min(Math.max((t - start) / (due - start), 0), 1)
  return 90 - 180 * u
}

export function isoAtNoon(iso: string): Date {
  return new Date(iso + 'T12:00:00')
}

/** Scatter adjacent tasks slightly so orbs rarely overlap exactly. */
export function spreadOffsetDeg(index: number, total: number, spread = 12): number {
  if (total <= 1) return 0
  const band = spread * Math.min(total - 1, 3)
  const step =
    total <= 3 ? spread : band / Math.max(total - 1, 1)
  return (index - (total - 1) / 2) * step
}

const rr = RADIUS_BY_STATUS.in_review
const dd = RADIUS_BY_STATUS.in_development
const oo = RADIUS_BY_STATUS.not_started

/** Map radial distance from center (px) to workflow status bands. */
export function statusFromDropRadius(px: number): TaskStatus {
  const midReviewDev = (rr + dd) / 2
  const midDevOuter = (dd + oo) / 2
  if (px <= midReviewDev) return 'in_review'
  if (px <= midDevOuter) return 'in_development'
  return 'not_started'
}

/** Earliest active start ↔ latest active due across all items (same window as timelines). */
function globalDeadlineWindowMs(
  items: readonly { startDate: string; dueDate: string }[],
): { earliest: number; latest: number } | null {
  if (!items.length) return null
  let earliest = Infinity
  let latest = -Infinity
  for (const it of items) {
    earliest = Math.min(earliest, isoAtNoon(it.startDate).getTime())
    latest = Math.max(latest, isoAtNoon(it.dueDate).getTime())
  }
  if (!Number.isFinite(earliest) || latest <= earliest) return null
  return { earliest, latest }
}

/** 0 … 1 where 0 is window start and 1 is latest due — for a linear “today” bar. */
export function globalTimelineProgress(
  items: readonly { startDate: string; dueDate: string }[],
  now: Date,
): number | null {
  const win = globalDeadlineWindowMs(items)
  if (!win) return null
  const t = now.getTime()
  return Math.min(Math.max((t - win.earliest) / (win.latest - win.earliest), 0), 1)
}

/** Degrees — same semantics as planets along the sprint arc (optional UI). */
export function globalTimelineNeedleDegrees(
  items: readonly { startDate: string; dueDate: string }[],
  now: Date,
): number | null {
  const win = globalDeadlineWindowMs(items)
  if (!win) return null
  const earliestISO = isoFromMsLocal(win.earliest)
  const latestISO = isoFromMsLocal(win.latest)
  return deadlineAngleDegrees(earliestISO, latestISO, now)
}

function isoFromMsLocal(ms: number): string {
  const d = new Date(ms)
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const da = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${da}`
}

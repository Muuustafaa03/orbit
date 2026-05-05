import { useMemo } from 'react'
import { useOrbit } from '../orbitContext'
import { formatDuePhrase } from '../duePhrase'
import {
  STATUS_LABEL,
  STATUS_RING_ORDER,
  type Priority,
  type TaskStatus,
} from '../mockData'

const priorityRank = (p: Priority) => ({ P0: 0, P1: 1, P2: 2 }[p])

function ringRank(s: TaskStatus) {
  return STATUS_RING_ORDER.indexOf(s)
}

function statusChipClass(s: TaskStatus) {
  return `status-chip status-chip--${s.replace(/_/g, '-')}`
}

type Props = {
  onOpenTask: (taskId: string) => void
}

export function TaskListView({ onOpenTask }: Props) {
  const { activeWorkspace } = useOrbit()
  const now = new Date()

  const rows = useMemo(() => {
    const tasks = activeWorkspace?.tasks ?? []
    return [...tasks].sort((a, b) => {
      const ra = ringRank(a.status)
      const rb = ringRank(b.status)
      if (ra !== rb) return ra - rb
      const pa = priorityRank(a.priority)
      const pb = priorityRank(b.priority)
      if (pa !== pb) return pa - pb
      return new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime()
    })
  }, [activeWorkspace])

  if (!activeWorkspace) {
    return (
      <div className="list-shell list-shell--empty" role="status">
        <p className="list-empty-title">No active orbit selected</p>
        <p className="list-empty-body">
          Choose an active workspace from the header dropdown or create a project
          to see tasks listed here with due-date context.
        </p>
      </div>
    )
  }

  return (
    <div className="list-shell">
      <header className="list-header">
        <h1 className="list-heading">{activeWorkspace.title}</h1>
        <p className="list-sub">{activeWorkspace.goal}</p>
      </header>

      <div className="table-scroller">
        <table className="orbit-table" role="table">
          <thead>
            <tr>
              <th scope="col">Task</th>
              <th scope="col">Status</th>
              <th scope="col">Priority</th>
              <th scope="col">Start</th>
              <th scope="col">Due</th>
              <th scope="col">Relative due</th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={6} className="due-cell">
                  No active tasks yet — absorb work into the sun or add tasks
                  via the shortcut.
                </td>
              </tr>
            ) : (
              rows.map((t) => (
                <tr
                  key={t.id}
                  className="orbit-table-row-action"
                  role="button"
                  tabIndex={0}
                  onClick={() => onOpenTask(t.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      onOpenTask(t.id)
                    }
                  }}
                >
                  <td>{t.title}</td>
                  <td>
                    <span className={statusChipClass(t.status)}>
                      {STATUS_LABEL[t.status]}
                    </span>
                  </td>
                  <td>
                    <span
                      className={`priority-pill pill-${t.priority.toLowerCase()}`}
                    >
                      {t.priority}
                    </span>
                  </td>
                  <td className="due-cell">{t.startDate}</td>
                  <td className="due-cell">{t.dueDate}</td>
                  <td className="due-cell">{formatDuePhrase(t.dueDate, now)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}

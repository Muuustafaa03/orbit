import { useEffect, useState } from 'react'
import type { CompletedTask } from '../mockData'

type SunHubTab = 'project' | 'history'

type Props = {
  open: boolean
  onClose: () => void
  projectTitle: string
  goal: string
  description: string
  completed: CompletedTask[]
  canArchive: boolean
  onMarkProjectComplete?: () => void
  /** Read-only archive gallery — copy tuned for completed orbits only. */
  archiveView?: boolean
  /** Which tab is selected when the modal opens. */
  initialTab?: SunHubTab
}

export function SunHubModal({
  open,
  onClose,
  projectTitle,
  goal,
  description,
  completed,
  canArchive,
  onMarkProjectComplete,
  archiveView = false,
  initialTab = 'project',
}: Props) {
  const [tab, setTab] = useState<SunHubTab>(initialTab)

  useEffect(() => {
    if (open)
      setTab(archiveView ? 'history' : initialTab)
  }, [open, archiveView, initialTab])

  if (!open) return null

  const sorted = [...completed].sort(
    (a, b) =>
      new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime(),
  )

  return (
    <div className="modal-root" role="presentation">
      <button
        type="button"
        className="modal-backdrop"
        aria-label="Close sun hub"
        onClick={onClose}
      />
      <div
        className="modal-panel sun-hub-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="sun-hub-title"
      >
        <div className="sun-hub-glow" aria-hidden />

        <h2 id="sun-hub-title" className="sun-hub-title">
          {projectTitle}
        </h2>

        <div className="sun-hub-tabs" role="tablist" aria-label="Sun hub sections">
          <button
            type="button"
            role="tab"
            id="sun-hub-tab-project"
            aria-selected={tab === 'project'}
            className={`sun-hub-tab ${tab === 'project' ? 'sun-hub-tab--active' : ''}`}
            onClick={() => setTab('project')}
          >
            Project
          </button>
          <button
            type="button"
            role="tab"
            id="sun-hub-tab-history"
            aria-selected={tab === 'history'}
            className={`sun-hub-tab ${tab === 'history' ? 'sun-hub-tab--active' : ''}`}
            onClick={() => setTab('history')}
          >
            History
          </button>
        </div>

        {tab === 'project' ? (
          <div
            role="tabpanel"
            aria-labelledby="sun-hub-tab-project"
            className="sun-hub-tab-panel"
          >
            <p className="sun-hub-goal">{goal}</p>
            <p className="sun-hub-desc">{description}</p>
          </div>
        ) : (
          <div
            role="tabpanel"
            aria-labelledby="sun-hub-tab-history"
            className="sun-hub-tab-panel"
          >
            <h3 className="sun-hub-sub">
              Completed tasks
              {sorted.length > 0 ? (
                <span className="sun-hub-sub-count"> ({sorted.length})</span>
              ) : null}
            </h3>
            <p className="sun-hub-completed-hint">
              {archiveView ? (
                <>
                  This project is archived in the Galactic Archive. Below is every
                  task that finished while it was active, with completion date.
                </>
              ) : (
                <>
                  Every task removed from the orbit—by sun capture, list/detail
                  complete, or <strong>Mark as Complete</strong> in project edit—shows
                  here with its finished timestamp.
                </>
              )}
            </p>
            <ul className="sun-hub-list">
              {sorted.length === 0 ? (
                <li className="sun-hub-empty">
                  Nothing in history yet; finish tasks to see them listed here.
                </li>
              ) : (
                sorted.map((c) => (
                  <li key={`${c.id}-${c.completedAt}`} className="sun-hub-item">
                    <span className="sun-hub-check" aria-hidden>
                      ●
                    </span>
                    <span className="sun-hub-task-title">{c.title}</span>
                    <span
                      className={`priority-pill pill-${c.priority.toLowerCase()}`}
                    >
                      {c.priority}
                    </span>
                    <time
                      dateTime={c.completedAt}
                      className="sun-hub-done"
                      title={c.completedAt}
                    >
                      {new Date(c.completedAt).toLocaleDateString(undefined, {
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric',
                      })}
                    </time>
                  </li>
                ))
              )}
            </ul>
          </div>
        )}

        <div className="sun-hub-footer">
          {tab === 'project' && canArchive && onMarkProjectComplete ? (
            <button
              type="button"
              className="sun-hub-complete-btn"
              onClick={onMarkProjectComplete}
            >
              Mark project as complete
            </button>
          ) : null}
          <button type="button" className="modal-done" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  )
}

import { useEffect, useMemo, useRef, useState } from 'react'
import type { WorkspaceSummary } from '../orbitContext'

type Props = {
  activeSummaries: WorkspaceSummary[]
  archivedSummaries: WorkspaceSummary[]
  activeWorkspaceId: string | null
  browseArchiveId: string | null
  onSwitchActive: (workspaceId: string) => void
  onBrowseArchive: (workspaceId: string) => void
}

export function ProjectSwitcher({
  activeSummaries,
  archivedSummaries,
  activeWorkspaceId,
  browseArchiveId,
  onSwitchActive,
  onBrowseArchive,
}: Props) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    function handleDoc(ev: MouseEvent) {
      if (!rootRef.current?.contains(ev.target as Node))
        setOpen(false)
    }
    document.addEventListener('mousedown', handleDoc)
    return () => document.removeEventListener('mousedown', handleDoc)
  }, [open])

  /**
   * Phase 15: if the active window is ever `null` while projects exist (e.g. archive edge),
   * recover to the first active summary; “No active orbit” only when the list is empty.
   */
  useEffect(() => {
    if (activeWorkspaceId)
      return
    if (browseArchiveId)
      return
    if (activeSummaries.length === 0)
      return
    onSwitchActive(activeSummaries[0]!.id)
  }, [
    activeWorkspaceId,
    browseArchiveId,
    activeSummaries,
    onSwitchActive,
  ])

  const triggerLabel = useMemo(() => {
    if (browseArchiveId) {
      const hit = archivedSummaries.find((s) => s.id === browseArchiveId)
      return hit?.title ?? 'Archive'
    }
    if (!activeWorkspaceId)
      return 'No active orbit'
    const hit = activeSummaries.find((s) => s.id === activeWorkspaceId)
    return hit?.title ?? 'Orbit'
  }, [
    browseArchiveId,
    archivedSummaries,
    activeWorkspaceId,
    activeSummaries,
  ])

  return (
    <div ref={rootRef} className="project-switcher">
      <button
        type="button"
        className={`project-switcher-trigger ${open ? 'project-switcher-trigger--open' : ''}`}
        aria-expanded={open}
        aria-haspopup="listbox"
        onClick={() => setOpen((o) => !o)}
      >
        <span className="project-switcher-label">
          {browseArchiveId ? 'Archive' : 'Orbit'}
        </span>
        <span className="project-switcher-value">{triggerLabel}</span>
        <span className="project-switcher-chevron" aria-hidden>
          ▾
        </span>
      </button>

      {open ? (
        <div
          className="project-switcher-menu"
          role="listbox"
          aria-label="Workspaces"
        >
          <div className="project-switcher-section-label" id="ps-active">
            Active projects
          </div>
          {activeSummaries.length === 0 ? (
            <div className="project-switcher-empty" role="status">
              No active projects — add one with the control at bottom-left.
            </div>
          ) : (
            activeSummaries.map((s) => (
              <button
                key={s.id}
                type="button"
                role="option"
                aria-selected={
                  s.id === activeWorkspaceId && browseArchiveId == null
                }
                className={`project-switcher-item ${s.id === activeWorkspaceId && browseArchiveId == null ? 'project-switcher-item--active' : ''}`}
                onClick={() => {
                  onSwitchActive(s.id)
                  setOpen(false)
                }}
              >
                {s.title}
              </button>
            ))
          )}

          <div
            className="project-switcher-section-label project-switcher-section-label--divider"
            id="ps-archived"
          >
            Completed projects
          </div>
          {archivedSummaries.length === 0 ? (
            <div className="project-switcher-empty project-switcher-empty--subtle" role="status">
              No completed projects yet.
            </div>
          ) : (
            archivedSummaries.map((s) => (
              <button
                key={s.id}
                type="button"
                role="option"
                aria-selected={s.id === browseArchiveId}
                className={`project-switcher-item project-switcher-item--archived ${s.id === browseArchiveId ? 'project-switcher-item--active' : ''}`}
                onClick={() => {
                  onBrowseArchive(s.id)
                  setOpen(false)
                }}
              >
                {s.title}
              </button>
            ))
          )}
        </div>
      ) : null}
    </div>
  )
}

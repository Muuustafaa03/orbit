import { useState } from 'react'
import type { Project } from '../mockData'

export type ProjectModalMode = 'create' | 'edit'

const BLANK_PROJECT: Project = {
  title: '',
  goal: '',
  description: '',
}

type FormProps = {
  mode: ProjectModalMode
  project: Project
  onClose: () => void
  onApply: (payload: { title: string; goal: string; description: string }) => void
  onMarkProjectComplete?: () => void
}

type Props = {
  open: boolean
  onClose: () => void
  mode: ProjectModalMode
  /** Initial values (edit = active project; create = blank) */
  project: Project
  onApply: (payload: { title: string; goal: string; description: string }) => void
  /** Edit mode: bulk-complete open tasks + archive celebration (see SolarSystem). */
  onMarkProjectComplete?: () => void
}

function ProjectForm({
  project,
  onClose,
  onApply,
  mode,
  onMarkProjectComplete,
}: FormProps) {
  const [title, setTitle] = useState(project.title)
  const [goal, setGoal] = useState(project.goal)
  const [desc, setDesc] = useState(project.description)

  function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!title.trim()) return
    onApply({
      title: title.trim(),
      goal: goal.trim(),
      description: desc.trim(),
    })
    onClose()
  }

  const heading = mode === 'create' ? 'New project' : 'Project narrative'
  const micro =
    mode === 'create'
      ? 'Creates a blank orbit and selects it. Add tasks from the bottom-right control.'
      : 'Shown in the Sun hub and when you hover or pin the project title in the header.'

  return (
    <div className="modal-root" role="presentation">
      <button
        type="button"
        className="modal-backdrop"
        aria-label={mode === 'create' ? 'Close new project' : 'Close edit project'}
        onClick={onClose}
      />
      <div
        className="modal-panel modal-narrow"
        role="dialog"
        aria-labelledby="project-heading"
      >
        <h2 id="project-heading" className="modal-heading">
          {heading}
        </h2>
        <p className="modal-micro">{micro}</p>
        <form onSubmit={submit} className="modal-form">
          <label className="field">
            <span>Title</span>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              placeholder="Orbit"
              autoComplete="off"
            />
          </label>
          <label className="field">
            <span>Goal</span>
            <input
              value={goal}
              onChange={(e) => setGoal(e.target.value)}
              placeholder={mode === 'create' ? 'Short north-star line' : ''}
            />
          </label>
          <label className="field">
            <span>Description</span>
            <textarea
              rows={mode === 'create' ? 4 : 5}
              value={desc}
              onChange={(e) => setDesc(e.target.value)}
              placeholder="What this orbit optimizes for"
            />
          </label>

          <div
            className={
              mode === 'edit' && onMarkProjectComplete
                ? 'modal-actions modal-actions--split'
                : 'modal-actions'
            }
          >
            <div className="modal-actions-left">
              {mode === 'edit' && onMarkProjectComplete ? (
                <button
                  type="button"
                  className="btn-project-complete"
                  onClick={onMarkProjectComplete}
                >
                  Mark as Complete
                </button>
              ) : null}
            </div>
            <div className="modal-actions-right">
              <button type="button" className="btn-ghost" onClick={onClose}>
                Cancel
              </button>
              <button type="submit" className="btn-primary">
                {mode === 'create' ? 'Create & select' : 'Save'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  )
}

export function AddProjectModal({
  open,
  onClose,
  mode,
  project,
  onApply,
  onMarkProjectComplete,
}: Props) {
  if (!open)
    return null

  const key =
    mode === 'create'
      ? 'create'
      : `${project.title}:${project.goal}:${project.description}`

  return (
    <ProjectForm
      key={key}
      onClose={onClose}
      mode={mode}
      project={project}
      onApply={onApply}
      onMarkProjectComplete={onMarkProjectComplete}
    />
  )
}

export { BLANK_PROJECT }

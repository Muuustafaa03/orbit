import { useState } from 'react'
import type { OrbitTask, Priority, TaskStatus } from '../mockData'
import { STATUS_LABEL } from '../mockData'

type Props = {
  open: boolean
  onClose: () => void
  onAdd: (task: Omit<OrbitTask, 'id'> & { id?: string }) => void
}

const priorities: Priority[] = ['P0', 'P1', 'P2']
const statuses: TaskStatus[] = ['not_started', 'in_development', 'in_review']

export function AddTaskModal({ open, onClose, onAdd }: Props) {
  const [title, setTitle] = useState('')
  const [desc, setDesc] = useState('')
  const [priority, setPriority] = useState<Priority>('P1')
  const [status, setStatus] = useState<TaskStatus>('not_started')
  const today = new Date()
  const defStart =
    `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`
  const [startDate, setStartDate] = useState(defStart)
  const [dueDate, setDueDate] = useState(defStart)

  if (!open) return null

  function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!title.trim()) return
    onAdd({
      title: title.trim(),
      description: desc.trim() || undefined,
      priority,
      status,
      startDate,
      dueDate,
    })
    setTitle('')
    setDesc('')
    setPriority('P1')
    setStatus('not_started')
    setStartDate(defStart)
    setDueDate(defStart)
    onClose()
  }

  return (
    <div className="modal-root" role="presentation">
      <button
        type="button"
        className="modal-backdrop"
        aria-label="Close add task"
        onClick={onClose}
      />
      <div
        className="modal-panel modal-narrow"
        role="dialog"
        aria-labelledby="add-task-heading"
      >
        <h2 id="add-task-heading" className="modal-heading">
          New task
        </h2>
        <form onSubmit={submit} className="modal-form">
          <label className="field">
            <span>Title</span>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              placeholder="Implement Orbit milestones"
              autoComplete="off"
            />
          </label>
          <label className="field">
            <span>Description (optional)</span>
            <textarea
              rows={3}
              value={desc}
              onChange={(e) => setDesc(e.target.value)}
              placeholder="Context links, acceptance..."
            />
          </label>

          <div className="field-row">
            <label className="field">
              <span>Priority</span>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as Priority)}
              >
                {priorities.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              <span>Status ring</span>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as TaskStatus)}
              >
                {statuses.map((s) => (
                  <option key={s} value={s}>
                    {STATUS_LABEL[s]}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="field-row">
            <label className="field">
              <span>Start</span>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                required
              />
            </label>
            <label className="field">
              <span>Due</span>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                required
              />
            </label>
          </div>

          <div className="modal-actions">
            <button type="button" className="btn-ghost" onClick={onClose}>
              Cancel
            </button>
            <button type="submit" className="btn-primary">
              Add task
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

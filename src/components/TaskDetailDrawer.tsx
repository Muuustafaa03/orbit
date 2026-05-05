import { useState } from 'react'
import type { OrbitTask, Priority, TaskStatus } from '../mockData'
import { STATUS_LABEL, STATUS_RING_ORDER } from '../mockData'
import { formatDuePhrase } from '../duePhrase'
import { useOrbitAudio } from '../OrbitAudioContext'

type Props = {
  task: OrbitTask | null
  onClose: () => void
  onMarkComplete: (taskId: string) => void
  updateTaskPartial: (
    taskId: string,
    patch: Partial<
      Pick<
        OrbitTask,
        'title' | 'description' | 'dueDate' | 'startDate' | 'priority' | 'status'
      >
    >,
  ) => void
  deleteTask: (taskId: string) => void
}

type EditorProps = {
  task: OrbitTask
  onClose: () => void
  onMarkComplete: (taskId: string) => void
  updateTaskPartial: Props['updateTaskPartial']
  deleteTask: (taskId: string) => void
}

const priorities: Priority[] = ['P0', 'P1', 'P2']

function TaskDrawerEditor({
  task,
  onClose,
  onMarkComplete,
  updateTaskPartial,
  deleteTask,
}: EditorProps) {
  const { playStatusChime, resumeAudio } = useOrbitAudio()
  const [title, setTitle] = useState(task.title)
  const [description, setDescription] = useState(task.description ?? '')
  const [priority, setPriority] = useState<Priority>(task.priority)
  const [status, setStatus] = useState<TaskStatus>(task.status)
  const [startDate, setStartDate] = useState(task.startDate)
  const [dueDate, setDueDate] = useState(task.dueDate)

  function handleSave(e: React.FormEvent) {
    e.preventDefault()
    if (!title.trim()) return
    updateTaskPartial(task.id, {
      title: title.trim(),
      description: description.trim() || undefined,
      priority,
      status,
      startDate,
      dueDate,
    })
    onClose()
  }

  function handleDelete() {
    if (
      !window.confirm(
        `Delete "${task.title}"? This cannot be undone for this orbit.`,
      )
    )
      return
    deleteTask(task.id)
    onClose()
  }

  const duePhrase = formatDuePhrase(task.dueDate)

  return (
    <>
      <form className="modal-form drawer-form" onSubmit={handleSave}>
        <h2 id="task-drawer-heading" className="drawer-heading-form">
          Task
        </h2>

        <label className="field">
          <span>Title</span>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />
        </label>

        <label className="field">
          <span>Description</span>
          <textarea
            rows={4}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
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
            <span>Status</span>
            <select
              value={status}
              onChange={(e) => {
                const next = e.target.value as TaskStatus
                if (next !== status) {
                  void resumeAudio()
                  playStatusChime()
                }
                setStatus(next)
              }}
            >
              {STATUS_RING_ORDER.map((s) => (
                <option key={s} value={s}>
                  {STATUS_LABEL[s]}
                </option>
              ))}
            </select>
          </label>
        </div>

        <div className="field-row">
          <label className="field">
            <span>Start date</span>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              required
            />
          </label>
          <label className="field">
            <span>Due date</span>
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              required
            />
          </label>
        </div>

        <p className="drawer-due-readout">{duePhrase}</p>

        <div className="drawer-actions-row">
          <button
            type="button"
            className="btn-danger-ghost"
            onClick={handleDelete}
          >
            Delete task
          </button>
          <button type="submit" className="btn-primary drawer-save-btn">
            Save
          </button>
        </div>
      </form>

      <div className="drawer-actions-secondary">
        <button
          type="button"
          className="btn-complete"
          onClick={() => onMarkComplete(task.id)}
        >
          Mark complete · absorb toward sun
        </button>
      </div>

      <p className="drawer-hint">
        Drag this task on canvas to jump between rings and change workflow
        stage.
      </p>
    </>
  )
}

export function TaskDetailDrawer({
  task,
  onClose,
  onMarkComplete,
  updateTaskPartial,
  deleteTask,
}: Props) {
  if (!task)
    return null

  return (
    <>
      <button
        type="button"
        className="drawer-scrim"
        aria-label="Close task details"
        onClick={onClose}
      />
      <aside
        className="task-drawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby="task-drawer-heading"
      >
        <button type="button" className="drawer-close-btn" onClick={onClose}>
          ×
        </button>

        <TaskDrawerEditor
          key={task.id}
          task={task}
          onClose={onClose}
          onMarkComplete={onMarkComplete}
          updateTaskPartial={updateTaskPartial}
          deleteTask={deleteTask}
        />
      </aside>
    </>
  )
}

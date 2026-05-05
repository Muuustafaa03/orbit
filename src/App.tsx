import { useCallback, useEffect, useMemo, useState } from 'react'
import { SolarSystem } from './components/SolarSystem'
import { TaskListView } from './components/TaskListView'
import { AddTaskModal } from './components/AddTaskModal'
import {
  AddProjectModal,
  BLANK_PROJECT,
  type ProjectModalMode,
} from './components/AddProjectModal'
import { ProjectTitleCenter } from './components/ProjectTitleCenter'
import { ProjectSwitcher } from './components/ProjectSwitcher'
import { TaskDetailDrawer } from './components/TaskDetailDrawer'
import { useOrbit } from './orbitContext'

type Mode = 'constellation' | 'list'

export default function App() {
  const [mode, setMode] = useState<Mode>('constellation')
  const [taskModalOpen, setTaskModalOpen] = useState(false)
  const [projectModalOpen, setProjectModalOpen] = useState(false)
  const [projectModalMode, setProjectModalMode] =
    useState<ProjectModalMode>('create')

  const {
    activeWorkspace,
    chromeWorkspace,
    browseArchiveId,
    activeWorkspaceId,
    addTask,
    mergeProjectPatch,
    createWorkspaceFromMeta,
    switchWorkspace,
    browseArchiveWorkspace,
    activeWorkspacesSummaries,
    archivedWorkspacesSummaries,
    completeTask,
    completeAllOpenTasks,
    updateTaskPartial,
    deleteTask,
  } = useOrbit()

  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null)
  const [projectCompletionSeq, setProjectCompletionSeq] = useState(0)

  const drawerTask = useMemo(() => {
    if (!activeWorkspace || !selectedTaskId) return null
    return activeWorkspace.tasks.find((t) => t.id === selectedTaskId) ?? null
  }, [activeWorkspace, selectedTaskId])

  useEffect(() => {
    if (!selectedTaskId)
      return
    if (!activeWorkspace?.tasks.some((t) => t.id === selectedTaskId))
      setSelectedTaskId(null)
  }, [activeWorkspace, selectedTaskId])

  function openProjectCreate() {
    setProjectModalMode('create')
    setProjectModalOpen(true)
  }

  function openProjectEdit() {
    if (!activeWorkspaceId) return
    setProjectModalMode('edit')
    setProjectModalOpen(true)
  }

  const projectFormInitial =
    projectModalMode === 'edit' && activeWorkspace
      ? {
          title: activeWorkspace.title,
          goal: activeWorkspace.goal,
          description: activeWorkspace.description,
        }
      : BLANK_PROJECT

  const canManageTasks = Boolean(activeWorkspaceId)

  const browseArchivedProject = useCallback(
    (workspaceId: string) => {
      browseArchiveWorkspace(workspaceId)
    },
    [browseArchiveWorkspace],
  )

  const handleModalMarkProjectComplete = useCallback(() => {
    if (!activeWorkspace) return
    const ok = window.confirm(
      `Mark “${activeWorkspace.title}” complete? All open tasks move to this project’s history; the orbit will archive after the finale.`,
    )
    if (!ok) return
    completeAllOpenTasks()
    setProjectCompletionSeq((s) => s + 1)
    setProjectModalOpen(false)
    setSelectedTaskId(null)
  }, [activeWorkspace, completeAllOpenTasks])

  return (
    <div className="app-shell">
      <header className="chrome">
        <div className="chrome-left">
          <div className="brand">
            <span className="brand-mark" aria-hidden />
            <span className="brand-name">Orbit</span>
          </div>
          <ProjectSwitcher
            activeSummaries={activeWorkspacesSummaries}
            archivedSummaries={archivedWorkspacesSummaries}
            browseArchiveId={browseArchiveId}
            activeWorkspaceId={activeWorkspaceId}
            onSwitchActive={switchWorkspace}
            onBrowseArchive={browseArchivedProject}
          />
        </div>

        <div className="chrome-center">
          {chromeWorkspace ? (
            <ProjectTitleCenter
              title={chromeWorkspace.title}
              goal={chromeWorkspace.goal}
              description={chromeWorkspace.description}
            />
          ) : null}
        </div>

        <div className="chrome-right">
          <div
            className="view-toggle"
            role="group"
            aria-label="View mode"
          >
            <button
              type="button"
              className={`seg ${mode === 'constellation' ? 'seg-on' : ''}`}
              onClick={() => setMode('constellation')}
              aria-pressed={mode === 'constellation'}
            >
              Constellation
            </button>
            <button
              type="button"
              className={`seg ${mode === 'list' ? 'seg-on' : ''}`}
              onClick={() => setMode('list')}
              aria-pressed={mode === 'list'}
            >
              List
            </button>
          </div>
        </div>
      </header>

      <main
        className={`stage ${mode === 'constellation' ? 'stage--constellation' : ''}`}
      >
        {mode === 'constellation' ? (
          <SolarSystem
            selectedTaskId={selectedTaskId}
            onSelectTask={setSelectedTaskId}
            onEditProject={openProjectEdit}
            onNavigateHome={() => setSelectedTaskId(null)}
            projectCompletionSeq={projectCompletionSeq}
          />
        ) : (
          <TaskListView onOpenTask={(id) => setSelectedTaskId(id)} />
        )}
      </main>

      <button
        type="button"
        className="fab fab-project"
        onClick={openProjectCreate}
      >
        Add project
      </button>
      <button
        type="button"
        className="fab fab-task"
        disabled={!canManageTasks}
        title={
          !canManageTasks ? 'Select or create an active project first.' : ''
        }
        aria-disabled={!canManageTasks}
        onClick={() => {
          if (canManageTasks) setTaskModalOpen(true)
        }}
      >
        Add task
      </button>

      <AddTaskModal
        open={taskModalOpen && canManageTasks}
        onClose={() => setTaskModalOpen(false)}
        onAdd={addTask}
      />

      <AddProjectModal
        open={projectModalOpen}
        onClose={() => setProjectModalOpen(false)}
        mode={projectModalMode}
        project={projectFormInitial}
        onApply={(payload) => {
          if (projectModalMode === 'create')
            createWorkspaceFromMeta(payload)
          else mergeProjectPatch(payload)
        }}
        onMarkProjectComplete={
          projectModalMode === 'edit' ? handleModalMarkProjectComplete : undefined
        }
      />

      <TaskDetailDrawer
        key={drawerTask?.id ?? 'closed'}
        task={drawerTask}
        onClose={() => setSelectedTaskId(null)}
        onMarkComplete={(id) => {
          completeTask(id)
          setSelectedTaskId(null)
        }}
        updateTaskPartial={updateTaskPartial}
        deleteTask={(id) => {
          deleteTask(id)
          setSelectedTaskId(null)
        }}
      />
    </div>
  )
}

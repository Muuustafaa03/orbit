import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useReducer,
  type ReactNode,
} from 'react'
import { pickCelestialHue } from './celestialHue'
import { suppressNextAutomaticEmptyOrbitCelebration } from './projectCompletionGuard'
import {
  WORKSPACE_MAIN_ID,
  DEFAULT_WORKSPACES_ORDER,
  seedWorkspaces,
  type CompletedTask,
  type OrbitTask,
  type ProjectWorkspace,
  type TaskStatus,
} from './mockData'

type OrbitStore = {
  workspacesById: Record<string, ProjectWorkspace>
  /** Display order new-first when prepending IDs */
  workspaceOrder: string[]
  activeWorkspaceId: string | null
  /** Gallery view: read-only archived orbit in the constellation (sun + history). */
  browseArchiveId: string | null
}

type MergePatchFields = Partial<
  Pick<ProjectWorkspace, 'title' | 'goal' | 'description'>
>

type TaskEditableFields = Partial<
  Pick<
    OrbitTask,
    'title' | 'description' | 'dueDate' | 'startDate' | 'priority' | 'status'
  >
>

type Action =
  | { type: 'switchWorkspace'; workspaceId: string }
  | { type: 'mergeActiveWorkspacePatch'; patch: MergePatchFields }
  | { type: 'updateTaskStatus'; taskId: string; status: TaskStatus }
  | {
      type: 'completeTask'
      taskId: string
      completedAtIso: string
    }
  | { type: 'addTask'; task: Omit<OrbitTask, 'id'> & { id?: string } }
  | { type: 'updateTaskPartial'; taskId: string; patch: TaskEditableFields }
  | { type: 'deleteTask'; taskId: string }
  | { type: 'createWorkspace'; meta: Omit<MergePatchFields, ''> & { title: string }; id?: string }
  | { type: 'archiveWorkspace'; workspaceId?: string }
  /** Move every open task into `completedTasks` (same timestamp); used for project completion flow. */
  | { type: 'completeAllOpenTasks' }
  | { type: 'browseArchiveWorkspace'; workspaceId: string }
  | { type: 'clearBrowseArchive' }

function taskUid() {
  return `t-${Math.random().toString(36).slice(2, 10)}`
}

function workspaceUid() {
  return `ws-${Math.random().toString(36).slice(2, 10)}`
}

/** Prefer first active workspace in order, skipping an optional id */
function pickNextActive(
  byId: Record<string, ProjectWorkspace>,
  workspaceOrder: string[],
  skipId?: string,
): string | null {
  for (const id of workspaceOrder) {
    if (id === skipId) continue
    const w = byId[id]
    if (w?.status === 'active') return id
  }
  return null
}

function mapWorkspace(
  state: OrbitStore,
  wid: string | null,
  mutate: (w: ProjectWorkspace) => ProjectWorkspace,
): OrbitStore {
  if (!wid || !state.workspacesById[wid]) return state
  const cur = state.workspacesById[wid]
  return {
    ...state,
    workspacesById: {
      ...state.workspacesById,
      [wid]: mutate(cur),
    },
  }
}

function reducer(state: OrbitStore, action: Action): OrbitStore {
  const activeId = state.activeWorkspaceId

  switch (action.type) {
    case 'switchWorkspace': {
      const w = state.workspacesById[action.workspaceId]
      if (!w || w.status !== 'active')
        return state
      return {
        ...state,
        activeWorkspaceId: action.workspaceId,
        browseArchiveId: null,
      }
    }

    case 'browseArchiveWorkspace': {
      const w = state.workspacesById[action.workspaceId]
      if (!w || w.status !== 'archived')
        return state
      return { ...state, browseArchiveId: action.workspaceId }
    }

    case 'clearBrowseArchive':
      return state.browseArchiveId == null
        ? state
        : { ...state, browseArchiveId: null }

    case 'mergeActiveWorkspacePatch':
      return mapWorkspace(state, activeId, (w) => ({
        ...w,
        ...action.patch,
      }))

    case 'updateTaskStatus':
      return mapWorkspace(state, activeId, (w) => ({
        ...w,
        tasks: w.tasks.map((t) =>
          t.id === action.taskId ? { ...t, status: action.status } : t,
        ),
      }))

    case 'completeTask': {
      const wid = activeId
      return mapWorkspace(state, wid, (w) => {
        const hit = w.tasks.find((t) => t.id === action.taskId)
        if (!hit)
          return w
        const nextCompleted: CompletedTask = {
          id: hit.id,
          title: hit.title,
          priority: hit.priority,
          completedAt: action.completedAtIso,
        }
        return {
          ...w,
          tasks: w.tasks.filter((t) => t.id !== action.taskId),
          completedTasks: [...w.completedTasks, nextCompleted],
        }
      })
    }

    case 'addTask':
      return mapWorkspace(state, activeId, (w) => {
        const incoming = action.task as Omit<OrbitTask, 'id'> & { id?: string }
        const { id, ...fields } = incoming
        const tid = id ?? taskUid()
        const nextTask: OrbitTask = {
          ...(fields as Omit<OrbitTask, 'id'>),
          id: tid,
        }
        return { ...w, tasks: [...w.tasks, nextTask] }
      })

    case 'updateTaskPartial':
      return mapWorkspace(state, activeId, (w) => ({
        ...w,
        tasks: w.tasks.map((t) =>
          t.id === action.taskId ? { ...t, ...action.patch } : t,
        ),
      }))

    case 'deleteTask':
      return mapWorkspace(state, activeId, (w) => ({
        ...w,
        tasks: w.tasks.filter((t) => t.id !== action.taskId),
      }))

    case 'createWorkspace': {
      const nid = action.id ?? workspaceUid()
      const nw: ProjectWorkspace = {
        id: nid,
        title: action.meta.title,
        goal: action.meta.goal ?? '',
        description: action.meta.description ?? '',
        status: 'active',
        celestialHue: pickCelestialHue(`${nid}:${action.meta.title}`),
        tasks: [],
        completedTasks: [],
      }
      const order = [nid, ...state.workspaceOrder.filter((x) => x !== nid)]
      return {
        ...state,
        workspacesById: { ...state.workspacesById, [nid]: nw },
        workspaceOrder: order,
        activeWorkspaceId: nid,
        browseArchiveId: null,
      }
    }

    case 'completeAllOpenTasks': {
      const wid = activeId
      if (!wid) return state
      return mapWorkspace(state, wid, (w) => {
        if (w.tasks.length === 0) return w
        const when = new Date().toISOString()
        const batch = w.tasks.map((t) => ({
          id: t.id,
          title: t.title,
          priority: t.priority,
          completedAt: when,
        }))
        return {
          ...w,
          tasks: [],
          completedTasks: [...w.completedTasks, ...batch],
        }
      })
    }

    case 'archiveWorkspace': {
      const tid = action.workspaceId ?? state.activeWorkspaceId
      if (!tid || !state.workspacesById[tid]) return state

      const when = new Date().toISOString()
      const nextById = {
        ...state.workspacesById,
        [tid]: {
          ...state.workspacesById[tid],
          status: 'archived' as const,
          projectCompletedAtIso: when,
        },
      }

      const archivingCurrentFocus = state.activeWorkspaceId === tid
      const nextFocused = archivingCurrentFocus
        ? pickNextActive(nextById, state.workspaceOrder, tid)
        : state.activeWorkspaceId

      const clearingBrowse =
        state.browseArchiveId != null && state.browseArchiveId === tid

      return {
        ...state,
        workspacesById: nextById,
        activeWorkspaceId: nextFocused ?? null,
        browseArchiveId: clearingBrowse ? null : state.browseArchiveId,
      }
    }

    default:
      return state
  }
}

const initialStore: OrbitStore = {
  workspacesById: seedWorkspaces(),
  workspaceOrder: [...DEFAULT_WORKSPACES_ORDER],
  activeWorkspaceId: WORKSPACE_MAIN_ID,
  browseArchiveId: null,
}

export type WorkspaceSummary = { id: string; title: string }

export type OrbitContextValue = {
  /** null when nothing active left */
  activeWorkspaceId: string | null
  activeWorkspace: ProjectWorkspace | undefined
  browseArchiveId: string | null
  /** Archived row selected in the dropdown (constellation = sun-only gallery). */
  browsedArchiveWorkspace: ProjectWorkspace | undefined
  chromeWorkspace: ProjectWorkspace | undefined
  /** Active workspaces for switcher UI */
  activeWorkspacesSummaries: WorkspaceSummary[]
  archivedWorkspacesSummaries: WorkspaceSummary[]
  switchWorkspace: (workspaceId: string) => void
  browseArchiveWorkspace: (workspaceId: string) => void
  clearBrowseArchive: () => void
  mergeProjectPatch: (patch: MergePatchFields) => void
  createWorkspaceFromMeta: (meta: MergePatchFields & { title: string }) => void
  archiveWorkspace: (workspaceId?: string) => void
  updateTaskStatus: (taskId: string, status: TaskStatus) => void
  completeTask: (taskId: string, completedAtIso?: string) => void
  addTask: (task: Omit<OrbitTask, 'id'> & { id?: string }) => void
  updateTaskPartial: (taskId: string, patch: TaskEditableFields) => void
  deleteTask: (taskId: string) => void
  /** Returns how many tasks were moved to history (0 if none). */
  completeAllOpenTasks: () => number
}

const OrbitContext = createContext<OrbitContextValue | null>(null)

export function OrbitProvider({ children }: { children: ReactNode }) {
  const [store, dispatch] = useReducer(reducer, initialStore)

  const activeWorkspaceId = store.activeWorkspaceId
  const activeWorkspace =
    activeWorkspaceId != null
      ? store.workspacesById[activeWorkspaceId]
      : undefined

  const activeWorkspacesSummaries = useMemo<WorkspaceSummary[]>(() => {
    const out: WorkspaceSummary[] = []
    for (const id of store.workspaceOrder) {
      const w = store.workspacesById[id]
      if (w?.status === 'active')
        out.push({ id: w.id, title: w.title })
    }
    return out
  }, [store.workspacesById, store.workspaceOrder])

  const archivedWorkspacesSummaries = useMemo<WorkspaceSummary[]>(() => {
    const out: WorkspaceSummary[] = []
    for (const id of store.workspaceOrder) {
      const w = store.workspacesById[id]
      if (w?.status === 'archived')
        out.push({ id: w.id, title: w.title })
    }
    return out
  }, [store.workspacesById, store.workspaceOrder])

  const browsedArchiveWorkspace =
    store.browseArchiveId != null
      ? store.workspacesById[store.browseArchiveId]
      : undefined

  const chromeWorkspace =
    browsedArchiveWorkspace ?? activeWorkspace

  const browseArchiveWorkspace = useCallback((workspaceId: string) => {
    dispatch({ type: 'browseArchiveWorkspace', workspaceId })
  }, [])

  const clearBrowseArchive = useCallback(() => {
    dispatch({ type: 'clearBrowseArchive' })
  }, [])

  const switchWorkspace = useCallback((workspaceId: string) => {
    dispatch({ type: 'switchWorkspace', workspaceId })
  }, [])

  const mergeProjectPatch = useCallback((patch: MergePatchFields) => {
    dispatch({ type: 'mergeActiveWorkspacePatch', patch })
  }, [])

  const createWorkspaceFromMeta = useCallback(
    (meta: MergePatchFields & { title: string }) => {
      dispatch({ type: 'createWorkspace', meta })
    },
    [],
  )

  const archiveWorkspace = useCallback((workspaceId?: string) => {
    dispatch({ type: 'archiveWorkspace', workspaceId })
  }, [])

  const updateTaskStatus = useCallback((taskId: string, status: TaskStatus) => {
    dispatch({ type: 'updateTaskStatus', taskId, status })
  }, [])

  const completeTask = useCallback(
    (taskId: string, completedAtIso = new Date().toISOString()) => {
      dispatch({ type: 'completeTask', taskId, completedAtIso })
    },
    [],
  )

  const addTask = useCallback(
    (task: Omit<OrbitTask, 'id'> & { id?: string }) => {
      dispatch({ type: 'addTask', task })
    },
    [],
  )

  const updateTaskPartial = useCallback(
    (taskId: string, patch: TaskEditableFields) => {
      dispatch({ type: 'updateTaskPartial', taskId, patch })
    },
    [],
  )

  const deleteTask = useCallback((taskId: string) => {
    dispatch({ type: 'deleteTask', taskId })
  }, [])

  const completeAllOpenTasks = useCallback((): number => {
    const wid = store.activeWorkspaceId
    const n = wid ? store.workspacesById[wid]?.tasks.length ?? 0 : 0
    if (n === 0) return 0
    suppressNextAutomaticEmptyOrbitCelebration()
    dispatch({ type: 'completeAllOpenTasks' })
    return n
  }, [store.activeWorkspaceId, store.workspacesById])

  const value = useMemo<OrbitContextValue>(
    () => ({
      activeWorkspaceId,
      activeWorkspace,
      browseArchiveId: store.browseArchiveId,
      browsedArchiveWorkspace,
      chromeWorkspace,
      activeWorkspacesSummaries,
      archivedWorkspacesSummaries,
      switchWorkspace,
      browseArchiveWorkspace,
      clearBrowseArchive,
      mergeProjectPatch,
      createWorkspaceFromMeta,
      archiveWorkspace,
      updateTaskStatus,
      completeTask,
      addTask,
      updateTaskPartial,
      deleteTask,
      completeAllOpenTasks,
    }),
    [
      activeWorkspaceId,
      activeWorkspace,
      store.browseArchiveId,
      browsedArchiveWorkspace,
      chromeWorkspace,
      activeWorkspacesSummaries,
      archivedWorkspacesSummaries,
      switchWorkspace,
      browseArchiveWorkspace,
      clearBrowseArchive,
      mergeProjectPatch,
      createWorkspaceFromMeta,
      archiveWorkspace,
      updateTaskStatus,
      completeTask,
      addTask,
      updateTaskPartial,
      deleteTask,
      completeAllOpenTasks,
    ],
  )

  return (
    <OrbitContext.Provider value={value}>{children}</OrbitContext.Provider>
  )
}

// eslint-disable-next-line react-refresh/only-export-components -- hook colocated with provider
export function useOrbit(): OrbitContextValue {
  const ctx = useContext(OrbitContext)
  if (!ctx)
    throw new Error('useOrbit must be used within OrbitProvider')
  return ctx
}


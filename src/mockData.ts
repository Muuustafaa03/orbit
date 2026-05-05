export type Priority = 'P0' | 'P1' | 'P2'

/** Workflow bands on rings—inner rings are closer to the goal / completion. */
export type TaskStatus = 'not_started' | 'in_development' | 'in_review'

export interface OrbitTask {
  id: string
  title: string
  description?: string
  priority: Priority
  status: TaskStatus
  /** ISO date (YYYY-MM-DD) — sprint / planning start */
  startDate: string
  /** ISO date (YYYY-MM-DD) */
  dueDate: string
}

export interface CompletedTask {
  id: string
  title: string
  priority: Priority
  /** ISO datetime when marked complete */
  completedAt: string
}

export interface Project {
  title: string
  /** Short line under the sun */
  goal: string
  description: string
}

export type WorkspaceStatus = 'active' | 'archived'

/** One project orbit: metadata + nested tasks. */
export interface ProjectWorkspace {
  id: string
  title: string
  goal: string
  description: string
  status: WorkspaceStatus
  /** When archived via “complete project”. */
  projectCompletedAtIso?: string
  /** Persistent accent for sun disk + solar flares (cyan / amber / red / violet family). */
  celestialHue?: string
  tasks: OrbitTask[]
  completedTasks: CompletedTask[]
}

export const WORKSPACE_MAIN_ID = 'ws-orbit'
export const WORKSPACE_SIDE_ID = 'ws-sidecar'
/** Extra seeded project (populated) — switch to it from the header if the main orbit was archived. */
export const WORKSPACE_NEBULA_ID = 'ws-nebula'

export const INITIAL_PROJECT: Project = {
  title: 'Orbit',
  goal: 'Ship Orbit MVP',
  description:
    'A constellation task board: each task is a spoke from the sun—closer to the sun means closer to done. Priority colors the spoke; the star shows deadline pressure.',
}

/** Outermost → innermost visually; spatial layout maps inner radius to closest-to-done. */
export const STATUS_RING_ORDER: TaskStatus[] = [
  'not_started',
  'in_development',
  'in_review',
]

export const RADIUS_BY_STATUS: Record<TaskStatus, number> = {
  not_started: 258,
  in_development: 176,
  /** Inner workflow ring — kept farther from the sun than absorb hit so review ≠ complete. */
  in_review: 148,
}

export const STATUS_LABEL: Record<TaskStatus, string> = {
  not_started: 'Not started',
  in_development: 'In development',
  in_review: 'In review',
}

/** Demo due spread vs local “today”: overdue, ≤3d (ring), ≤7d (swell), farther out. */
export const MOCK_TASKS: OrbitTask[] = [
  {
    id: 't1',
    title: 'Auth & session hardening',
    description: 'Harden JWT refresh, revoke paths, and session fixation checks.',
    priority: 'P0',
    status: 'in_review',
    startDate: '2026-04-01',
    dueDate: '2026-04-28',
  },
  {
    id: 't2',
    title: 'Analytics pipeline rollout',
    description: 'Stage events into warehouse with idempotent ingestion.',
    priority: 'P0',
    status: 'in_development',
    startDate: '2026-04-10',
    dueDate: '2026-05-04',
  },
  {
    id: 't3',
    title: 'Dashboard performance pass',
    description: 'Reduce LCP on main dashboard widgets and virtualization.',
    priority: 'P1',
    status: 'in_development',
    startDate: '2026-04-20',
    dueDate: '2026-05-06',
  },
  {
    id: 't4',
    title: 'Design system parity',
    description: 'Align spacing tokens with Figma and document patterns.',
    priority: 'P1',
    status: 'not_started',
    startDate: '2026-04-28',
    dueDate: '2026-05-09',
  },
  {
    id: 't5',
    title: 'Internal docs sprint',
    description: 'API reference and onboarding runbooks.',
    priority: 'P2',
    status: 'not_started',
    startDate: '2026-05-01',
    dueDate: '2026-05-22',
  },
  {
    id: 't6',
    title: 'Q3 roadmap workshop',
    description: 'Facilitate cross-team roadmap session and outcomes doc.',
    priority: 'P2',
    status: 'not_started',
    startDate: '2026-04-29',
    dueDate: '2026-09-01',
  },
]

export const INITIAL_COMPLETED: CompletedTask[] = [
  {
    id: 'c1',
    title: 'Sprint kickoff checklist',
    priority: 'P2',
    completedAt: '2026-04-25T14:30:00.000Z',
  },
]

/** Same shape as MOCK_TASKS — new ids for a backup / demo workspace. */
export const NEBULA_MOCK_TASKS: OrbitTask[] = [
  {
    id: 'n1',
    title: 'Auth & session hardening',
    description: 'Harden JWT refresh, revoke paths, and session fixation checks.',
    priority: 'P0',
    status: 'in_review',
    startDate: '2026-04-01',
    dueDate: '2026-04-28',
  },
  {
    id: 'n2',
    title: 'Analytics pipeline rollout',
    description: 'Stage events into warehouse with idempotent ingestion.',
    priority: 'P0',
    status: 'in_development',
    startDate: '2026-04-10',
    dueDate: '2026-05-04',
  },
  {
    id: 'n3',
    title: 'Dashboard performance pass',
    description: 'Reduce LCP on main dashboard widgets and virtualization.',
    priority: 'P1',
    status: 'in_development',
    startDate: '2026-04-20',
    dueDate: '2026-05-06',
  },
  {
    id: 'n4',
    title: 'Design system parity',
    description: 'Align spacing tokens with Figma and document patterns.',
    priority: 'P1',
    status: 'not_started',
    startDate: '2026-04-28',
    dueDate: '2026-05-09',
  },
  {
    id: 'n5',
    title: 'Internal docs sprint',
    description: 'API reference and onboarding runbooks.',
    priority: 'P2',
    status: 'not_started',
    startDate: '2026-05-01',
    dueDate: '2026-05-22',
  },
  {
    id: 'n6',
    title: 'Q3 roadmap workshop',
    description: 'Facilitate cross-team roadmap session and outcomes doc.',
    priority: 'P2',
    status: 'not_started',
    startDate: '2026-04-29',
    dueDate: '2026-09-01',
  },
]

export const SIDE_MOCK_TASKS: OrbitTask[] = [
  {
    id: 's1',
    title: 'Spike: vector search PoC',
    description: 'Rough latency vs quality tradeoffs for task search.',
    priority: 'P1',
    status: 'in_development',
    startDate: '2026-05-01',
    dueDate: '2026-05-20',
  },
  {
    id: 's2',
    title: 'Interview notes synthesis',
    description: 'Summarize user interviews into themes doc.',
    priority: 'P2',
    status: 'not_started',
    startDate: '2026-05-02',
    dueDate: '2026-05-15',
  },
]

export const DEFAULT_WORKSPACES_ORDER: readonly string[] = [
  WORKSPACE_MAIN_ID,
  WORKSPACE_NEBULA_ID,
  WORKSPACE_SIDE_ID,
]

/** Initial multi-project seeds (two active workspaces). */
export function seedWorkspaces(): Record<string, ProjectWorkspace> {
  return {
    [WORKSPACE_MAIN_ID]: {
      id: WORKSPACE_MAIN_ID,
      title: INITIAL_PROJECT.title,
      goal: INITIAL_PROJECT.goal,
      description: INITIAL_PROJECT.description,
      status: 'active',
      celestialHue: '#22d3ee',
      tasks: MOCK_TASKS,
      completedTasks: INITIAL_COMPLETED,
    },
    [WORKSPACE_NEBULA_ID]: {
      id: WORKSPACE_NEBULA_ID,
      title: 'Nebula',
      goal: 'Ship Nebula slice',
      description:
        'Backup demo orbit with the same task mix as the default — use this if Orbit was archived by mistake (refresh the page to reload seed data).',
      status: 'active',
      celestialHue: '#fbbf24',
      tasks: NEBULA_MOCK_TASKS,
      completedTasks: [],
    },
    [WORKSPACE_SIDE_ID]: {
      id: WORKSPACE_SIDE_ID,
      title: 'Research lane',
      goal: 'Validate hypotheses',
      description:
        'Exploratory spike work that may spin up into formal Orbit projects later.',
      status: 'active',
      celestialHue: '#a855f7',
      tasks: SIDE_MOCK_TASKS,
      completedTasks: [],
    },
  }
}

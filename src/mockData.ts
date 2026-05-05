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

export const INITIAL_PROJECT: Project = {
  title: 'Orbit',
  goal: '',
  description: '',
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

export const DEFAULT_WORKSPACES_ORDER: readonly string[] = [WORKSPACE_MAIN_ID]

/** Fresh install: one active workspace, no seeded tasks. */
export function seedWorkspaces(): Record<string, ProjectWorkspace> {
  return {
    [WORKSPACE_MAIN_ID]: {
      id: WORKSPACE_MAIN_ID,
      title: INITIAL_PROJECT.title,
      goal: INITIAL_PROJECT.goal,
      description: INITIAL_PROJECT.description,
      status: 'active',
      celestialHue: '#22d3ee',
      tasks: [],
      completedTasks: [],
    },
  }
}

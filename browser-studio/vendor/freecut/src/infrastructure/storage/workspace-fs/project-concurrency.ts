export class ProjectLockUnavailableError extends Error {
  constructor() {
    super('This browser cannot safely coordinate project saves across tabs. Use a recent browser and try again.')
    this.name = 'ProjectLockUnavailableError'
  }
}

export class ProjectConflictError extends Error {
  readonly code = 'PROJECT_CONFLICT'
  readonly projectId: string
  readonly expectedRevision: number
  readonly actualRevision: number

  constructor(
    projectId: string,
    expectedRevision: number,
    actualRevision: number,
  ) {
    super('This project was saved in another tab. Your local timeline was not saved over it. Download a project archive before reloading.')
    this.name = 'ProjectConflictError'
    this.projectId = projectId
    this.expectedRevision = expectedRevision
    this.actualRevision = actualRevision
  }
}

export function withProjectLock<T>(id: string, operation: () => Promise<T>): Promise<T> {
  if (typeof navigator === 'undefined' || !navigator.locks?.request) {
    return Promise.reject(new ProjectLockUnavailableError())
  }
  return navigator.locks.request(`openhiggsfield:project:${id}`, { mode: 'exclusive' }, operation)
}

export function withProjectReadLock<T>(id: string, operation: () => Promise<T>): Promise<T> {
  if (typeof navigator === 'undefined' || !navigator.locks?.request) return operation()
  return navigator.locks.request(`openhiggsfield:project:${id}`, { mode: 'shared' }, operation)
}

export function withOptionalProjectLock<T>(id: string, operation: () => Promise<T>): Promise<T> {
  if (typeof navigator === 'undefined' || !navigator.locks?.request) return operation()
  return withProjectLock(id, operation)
}

export async function compareAndWriteProjectTimeline<T>(
  projectId: string,
  expectedRevision: number,
  readCurrent: () => Promise<{ value: T; revision: number } | undefined>,
  commit: (current: T, nextRevision: number) => Promise<T>,
): Promise<{ value: T; revision: number }> {
  // Workspace files lack transactions; the same-origin lock covers the full
  // read/compare/atomic-replace sequence for every project writer.
  return withProjectLock(projectId, async () => {
    const current = await readCurrent()
    if (!current) throw new Error(`Project not found: ${projectId}`)
    if (current.revision !== expectedRevision) {
      throw new ProjectConflictError(projectId, expectedRevision, current.revision)
    }
    const revision = current.revision + 1
    const value = await commit(current.value, revision)
    return { value, revision }
  })
}

import { afterEach, expect, test } from 'vitest'
import { useTimelineSettingsStore } from './timeline-settings-store'

afterEach(() => {
  useTimelineSettingsStore.setState({
    isDirty: false,
    generation: 0,
    recoveredGeneration: null,
    saveInProgress: 0,
    hasSaveConflict: false,
  })
})

test('a delayed save cannot mark a newer timeline generation clean', async () => {
  const store = useTimelineSettingsStore.getState()
  store.markDirty()
  const snapshotGeneration = useTimelineSettingsStore.getState().generation
  const persisted: string[] = []
  let finishSave!: () => void
  const delayedThumbnail = new Promise<void>((resolve) => { finishSave = resolve })
  const saveSnapshot = async (label: string, generation: number, thumbnailWork: Promise<void>) => {
    await thumbnailWork
    persisted.push(label)
    useTimelineSettingsStore.getState().markCleanIfGeneration(generation)
  }

  const firstSave = saveSnapshot('generation N', snapshotGeneration, delayedThumbnail)
  useTimelineSettingsStore.getState().markDirty()
  finishSave()
  await firstSave

  expect(persisted).toEqual(['generation N'])
  expect(useTimelineSettingsStore.getState().isDirty).toBe(true)

  const latest = useTimelineSettingsStore.getState()
  await saveSnapshot('generation N+1', latest.generation, Promise.resolve())
  expect(persisted).toEqual(['generation N', 'generation N+1'])
  expect(useTimelineSettingsStore.getState().isDirty).toBe(false)
})

test('close protection covers dirty, conflicted, saving, and unrecovered timeline states', () => {
  const store = useTimelineSettingsStore.getState()
  expect(store.shouldWarnBeforeUnload()).toBe(false)

  store.markDirty()
  expect(useTimelineSettingsStore.getState().shouldWarnBeforeUnload()).toBe(true)
  const generation = useTimelineSettingsStore.getState().generation
  expect(useTimelineSettingsStore.getState().markRecovered(generation)).toBe(true)
  expect(useTimelineSettingsStore.getState().shouldWarnBeforeUnload()).toBe(false)

  useTimelineSettingsStore.getState().markDirty()
  useTimelineSettingsStore.getState().beginSave()
  useTimelineSettingsStore.getState().markClean()
  expect(useTimelineSettingsStore.getState().shouldWarnBeforeUnload()).toBe(true)
  useTimelineSettingsStore.getState().endSave()
  expect(useTimelineSettingsStore.getState().shouldWarnBeforeUnload()).toBe(false)

  useTimelineSettingsStore.getState().markDirty()
  useTimelineSettingsStore.getState().markSaveConflict()
  expect(useTimelineSettingsStore.getState().shouldWarnBeforeUnload()).toBe(true)
  const conflictGeneration = useTimelineSettingsStore.getState().generation
  expect(useTimelineSettingsStore.getState().markRecovered(conflictGeneration)).toBe(true)
  expect(useTimelineSettingsStore.getState().shouldWarnBeforeUnload()).toBe(false)
})

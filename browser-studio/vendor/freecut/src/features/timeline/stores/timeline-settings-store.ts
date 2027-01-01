import { create } from 'zustand'

/**
 * Timeline settings state - FPS, scroll position, snap, dirty tracking.
 * These are UI/editor settings, not timeline content.
 */

interface TimelineSettingsState {
  fps: number
  scrollPosition: number
  snapEnabled: boolean
  audioSkimmingEnabled: boolean
  isDirty: boolean
  generation: number
  recoveredGeneration: number | null
  saveInProgress: number
  hasSaveConflict: boolean
  /** True while loadTimeline() is in progress - used to coordinate initial player sync */
  isTimelineLoading: boolean
}

interface TimelineSettingsActions {
  setFps: (fps: number) => void
  setScrollPosition: (position: number) => void
  setSnapEnabled: (enabled: boolean) => void
  toggleSnap: () => void
  setAudioSkimmingEnabled: (enabled: boolean) => void
  toggleAudioSkimming: () => void
  setIsDirty: (dirty: boolean) => void
  markDirty: () => void
  markClean: () => void
  markCleanIfGeneration: (generation: number) => boolean
  markRecovered: (generation: number) => boolean
  beginSave: () => void
  endSave: () => void
  markSaveConflict: () => void
  shouldWarnBeforeUnload: () => boolean
  setTimelineLoading: (loading: boolean) => void
}

export const useTimelineSettingsStore = create<TimelineSettingsState & TimelineSettingsActions>()(
  (set, get) => ({
    // State
    fps: 30,
    scrollPosition: 0,
    snapEnabled: true,
    audioSkimmingEnabled: true,
    isDirty: false,
    generation: 0,
    recoveredGeneration: null,
    saveInProgress: 0,
    hasSaveConflict: false,
    isTimelineLoading: true, // Start true - set false after loadTimeline completes

    // Actions
    setFps: (fps) => set({ fps }),
    setScrollPosition: (position) => set({ scrollPosition: position }),
    setSnapEnabled: (enabled) => set({ snapEnabled: enabled }),
    toggleSnap: () => set((state) => ({ snapEnabled: !state.snapEnabled })),
    setAudioSkimmingEnabled: (enabled) => set({ audioSkimmingEnabled: enabled }),
    toggleAudioSkimming: () =>
      set((state) => ({ audioSkimmingEnabled: !state.audioSkimmingEnabled })),
    setIsDirty: (dirty) => set((state) => ({
      isDirty: dirty,
      generation: dirty ? state.generation + 1 : state.generation,
      recoveredGeneration: dirty ? state.recoveredGeneration : state.generation,
      hasSaveConflict: dirty ? state.hasSaveConflict : false,
    })),
    markDirty: () => set((state) => ({
      isDirty: true,
      generation: state.generation + 1,
    })),
    markClean: () => set((state) => ({
      isDirty: false,
      recoveredGeneration: state.generation,
      hasSaveConflict: false,
    })),
    markCleanIfGeneration: (generation) => {
      if (get().generation !== generation) return false
      get().markClean()
      return true
    },
    markRecovered: (generation) => {
      if (get().generation !== generation) return false
      set({ recoveredGeneration: generation })
      return true
    },
    beginSave: () => set((state) => ({ saveInProgress: state.saveInProgress + 1 })),
    endSave: () => set((state) => ({ saveInProgress: Math.max(0, state.saveInProgress - 1) })),
    markSaveConflict: () => set({ hasSaveConflict: true }),
    shouldWarnBeforeUnload: () => {
      const state = get()
      return state.saveInProgress > 0
        || state.hasSaveConflict && state.recoveredGeneration !== state.generation
        || state.isDirty && state.recoveredGeneration !== state.generation
    },
    setTimelineLoading: (loading) => set({ isTimelineLoading: loading }),
  }),
)

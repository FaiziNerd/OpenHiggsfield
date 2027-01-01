// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import type { PropsWithChildren } from 'react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import type { Project } from '@/types/project'
import { useTimelineSettingsStore } from '@/features/timeline/stores/timeline-settings-store'
import { BundleExportDialog } from './bundle-export-dialog'

const service = vi.hoisted(() => ({
  exportProjectBundle: vi.fn(),
  exportProjectBundleStreaming: vi.fn(),
  downloadBundle: vi.fn(),
}))

vi.mock('react-i18next', () => ({ useTranslation: () => ({ t: (key: string) => key }) }))
vi.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children }: PropsWithChildren) => <>{children}</>,
  DialogContent: ({ children }: PropsWithChildren) => <div>{children}</div>,
  DialogDescription: ({ children }: PropsWithChildren) => <p>{children}</p>,
  DialogHeader: ({ children }: PropsWithChildren) => <div>{children}</div>,
  DialogTitle: ({ children }: PropsWithChildren) => <h2>{children}</h2>,
}))
vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: PropsWithChildren<Record<string, unknown>>) => <button {...props}>{children}</button>,
}))
vi.mock('@/components/ui/progress', () => ({ Progress: () => <div /> }))
vi.mock('@/components/ui/alert', () => ({
  Alert: ({ children }: PropsWithChildren) => <div>{children}</div>,
  AlertDescription: ({ children }: PropsWithChildren) => <div>{children}</div>,
}))
vi.mock('../services/bundle-export-service', () => service)

const project = { id: 'project', name: 'Project', timeline: {} } as Project

beforeEach(() => {
  vi.clearAllMocks()
})

afterEach(() => {
  cleanup()
  useTimelineSettingsStore.setState({
    isDirty: false,
    generation: 0,
    recoveredGeneration: null,
    saveInProgress: 0,
    hasSaveConflict: false,
  })
})

test('a failed archive export does not mark a conflicted timeline recovered', async () => {
  const state = useTimelineSettingsStore.getState()
  state.markDirty()
  useTimelineSettingsStore.getState().markSaveConflict()
  const onRecoveryExported = vi.fn()
  service.exportProjectBundle.mockRejectedValue(new Error('archive write failed'))

  render(
    <BundleExportDialog
      open
      onClose={vi.fn()}
      projectId={project.id}
      projectSnapshot={project}
      onRecoveryExported={onRecoveryExported}
    />,
  )

  expect(await screen.findByText('projects.bundleExport.exportFailed')).toBeTruthy()
  expect(onRecoveryExported).not.toHaveBeenCalled()
  expect(useTimelineSettingsStore.getState().shouldWarnBeforeUnload()).toBe(true)
})

test('a successful archive download marks its snapshot as recovered', async () => {
  const state = useTimelineSettingsStore.getState()
  state.markDirty()
  const onRecoveryExported = vi.fn(() => {
    const current = useTimelineSettingsStore.getState()
    current.markRecovered(current.generation)
  })
  service.exportProjectBundle.mockResolvedValue({
    blob: new Blob(['archive']),
    filename: 'project.freecut.zip',
    size: 7,
    mediaCount: 0,
  })

  render(
    <BundleExportDialog
      open
      onClose={vi.fn()}
      projectId={project.id}
      projectSnapshot={project}
      onRecoveryExported={onRecoveryExported}
    />,
  )

  fireEvent.click(await screen.findByRole('button', { name: 'projects.bundleExport.download' }))
  expect(service.downloadBundle).toHaveBeenCalledOnce()
  expect(onRecoveryExported).toHaveBeenCalledOnce()
  expect(useTimelineSettingsStore.getState().shouldWarnBeforeUnload()).toBe(false)
})

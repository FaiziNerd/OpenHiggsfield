/** The example film from the project's own README, with its three stills. */
import { keep, projects, sampleProject } from '@openhiggsfield/studio-core';
import type { Project } from '@openhiggsfield/contracts';
export const SIGNAL = ['./examples/signal-1.jpg', './examples/signal-2.jpg', './examples/signal-3.jpg'];
export async function openSignal(): Promise<Project> { const project = sampleProject(); for (const [i, address] of SIGNAL.entries()) { const shot = project.shots[i]; const answer = await fetch(address).catch(() => undefined); if (shot && answer?.ok) shot.imageId = await keep(await answer.blob(), `The Signal ${i + 1}`); } await projects.save(project); return project; }

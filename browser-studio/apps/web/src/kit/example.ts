/** The example film from the project's own README, with its three stills. */
import { examplePicture } from './example-picture.ts';
import { forget, keep, projects, sampleProject } from '@openhiggsfield/studio-core';
import type { Project } from '@openhiggsfield/contracts';
export const SIGNAL = ['./examples/signal-1.avif', './examples/signal-2.avif', './examples/signal-3.avif'];
export async function openSignal(): Promise<Project> {
  const project = sampleProject();
  const media = await Promise.all(SIGNAL.map(async address => {
    const picture = await examplePicture(address);
    if (!picture.type.startsWith('image/')) {
      throw Error('An example picture is missing. Reload the studio or start with your own pictures.');
    }
    return picture;
  }));
  const created:string[] = [];
  try {
    for (const [i, file] of media.entries()) {
      const id = await keep(file, 'The Signal ' + (i + 1));
      created.push(id);
      project.shots[i]!.imageId = id;
    }
    await projects.save(project);
    return project;
  } catch (error) {
    if (!projects.find(project.id)) await Promise.all(created.map(forget));
    throw error;
  }
}

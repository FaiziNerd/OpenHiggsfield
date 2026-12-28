// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { projects, sampleProject } from '@openhiggsfield/studio-core';
import { parse } from '../../kit/router.ts';
import { readRemix, remixLink } from './remix.ts';
import { Share } from './share.tsx';

afterEach(() => {
  cleanup();
  projects.items.set([]);
  location.hash = '';
});

it('shares a portable storyboard and saves a new project only on confirmation', async () => {
  const original = sampleProject();
  original.title = '☀️ Film #1? + & 東京';
  original.shots[0]!.imageId = 'asset_private';
  original.characters[0]!.imageId = 'asset_portrait';
  original.extras = { note: 'private' };
  original.shots[0]!.extras = { note: 'private' };
  await projects.save(original);
  const page = render(<Share incoming={null} />);
  fireEvent.click(screen.getByRole('button', { name: 'Create remix link' }));
  const url = new URL((screen.getByLabelText('Remix link') as HTMLInputElement).value);
  const { query } = parse(url.hash.slice(2));
  const incoming = query.get('remix');
  expect(incoming).not.toContain('private');
  expect(incoming).not.toContain('asset_portrait');
  page.rerender(<Share incoming={incoming} />);
  expect(screen.getByRole('heading', { name: original.title })).toBeTruthy();
  expect(projects.items.get()).toHaveLength(1);
  await waitFor(() => expect((screen.getByText('Remix in Cinema Studio') as HTMLButtonElement).disabled).toBe(false));
  fireEvent.click(screen.getByText('Remix in Cinema Studio'));
  await waitFor(() => expect(location.hash).toMatch(/^#\/cinema\/project_/));
  const copy = projects.find(location.hash.split('/').at(-1)!)!;
  expect(copy.id).not.toBe(original.id);
  expect(copy.title).toBe('Remix of ' + original.title);
  expect(copy.shots[0]!.action).toBe(original.shots[0]!.action);
  expect(copy.shots[0]!.characterIds).toEqual([copy.characters[0]!.id]);
  expect(projects.find(original.id)).toEqual(original);
});

it('drops injected asset IDs and local query parameters and rejects oversized or malformed links', () => {
  const p = sampleProject();
  p.shots[0]!.videoId = 'asset_test';
  p.shots[0]!.extras = { takes: ['secret'] };
  const copy = readRemix(JSON.stringify(p));
  expect(copy.shots[0]!.videoId).toBeUndefined();
  expect(copy.shots[0]!.extras).toEqual({});
  expect(remixLink(p, 'https://example.org/studio/?token=private#/community')).toMatch(/^https:\/\/example.org\/studio\/#\/community\?remix=/);
  expect(() => remixLink({ ...p, title: 'a'.repeat(17000) }, location.href)).toThrow(/too long/);
  render(<Share incoming="{" />);
  expect(screen.getByRole('alert').textContent).toMatch(/invalid/);
  expect(screen.queryByText('Remix in Cinema Studio')).toBeNull();
});

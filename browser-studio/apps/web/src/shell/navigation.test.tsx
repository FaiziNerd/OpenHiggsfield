// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { parse } from '../kit/router.ts';
import { CreationMenu } from './creation-menu.tsx';
import { MobileDock } from './dock.tsx';
import { menus } from './menus.ts';

afterEach(cleanup);

it('keeps mobile aliases and their query parameters on the editor and library routes', () => {
  expect(parse('start/imagine').path).toEqual(['image', 'create']);
  const gallery = parse('gallery/all?show=favourites');
  expect(gallery.path).toEqual(['library']);
  expect(gallery.query.get('show')).toEqual('favourites');
});

it('marks only the active discovery page and includes an accessible Generate shortcut', () => {
  const { container } = render(<MobileDock current="library" />);
  expect(container.querySelectorAll('[aria-current=page]')).toHaveLength(1);
  expect(container.querySelector('[aria-current=page]')?.getAttribute('href')).toBe('#/gallery/all');
  expect(screen.getByRole('link', { name: 'Generate' }).getAttribute('href')).toBe('#/start/imagine');
  expect(screen.getByRole('link', { name: 'Profile' }).getAttribute('href')).toBe('#/profile');
});

it('opens the full editor from each primary creation card while retaining the launchers', () => {
  for (const kind of ['image', 'video'] as const) {
    const menu = menus[kind]!();
    expect(menu.cards[0]?.href).toBe('#/ai/' + kind);
    expect(menu.columns[0]?.links.some(l => l.href === '#/' + kind)).toBe(true);
  }
});

it('expands feature links independently of the model list and keeps the Canvas shortcut', () => {
  const menu = menus.video!();
  render(<CreationMenu kind="video" menu={menu} />);
  const more = screen.getByRole('button', { name: 'More features' });
  expect(screen.queryByRole('link', { name: 'Canvas' })).toBeNull();
  fireEvent.click(more);
  expect(screen.getByRole('link', { name: 'Canvas' }).getAttribute('href')).toBe('#/canvas');
  expect(screen.getByRole('button', { name: 'More models' }).getAttribute('aria-expanded')).toBe('false');
  fireEvent.click(more);
  expect(screen.queryByRole('link', { name: 'Canvas' })).toBeNull();
});

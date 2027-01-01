// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { getEditDrafts, newEdit, removeEditDraft, saveEditDraft } from '@openhiggsfield/studio-core';
import { afterEach, expect, test } from 'vitest';
import { createEditingRoomTabIdentity } from './edit-tab-identity';

const storageKey = 'openhiggsfield.editing-room-tab';

function makeStorage(initial: Record<string, string> = {}) {
  const values = new Map(Object.entries(initial));
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value); },
  };
}

function makeLockManager() {
  const held = new Set<string>();
  return {
    request: (name: string, _options: { ifAvailable: boolean }, callback: (lock: object | null) => Promise<void> | void) => {
      if (held.has(name)) return Promise.resolve(callback(null));
      held.add(name);
      return Promise.resolve(callback({})).finally(() => held.delete(name));
    },
  } as unknown as LockManager;
}

function tab(storage: ReturnType<typeof makeStorage>, locks: LockManager) {
  const lifecycle = new EventTarget();
  return {
    lifecycle,
    identity: createEditingRoomTabIdentity({ getStorage: () => storage, getLocks: () => locks, lifecycle }),
  };
}

function dispatchPageEvent(
  lifecycle: EventTarget,
  type: 'pagehide' | 'pageshow',
  persisted: boolean,
) {
  const event = new Event(type);
  Object.defineProperty(event, 'persisted', { value: persisted });
  lifecycle.dispatchEvent(event);
}

afterEach(() => {
  window.dispatchEvent(new Event('pagehide'));
});

test('duplicated tab identities isolate recovery drafts and reload can reclaim its own draft', async () => {
  const locks = makeLockManager();
  const firstStorage = makeStorage({ [storageKey]: 'copied-tab-id' });
  const secondStorage = makeStorage({ [storageKey]: 'copied-tab-id' });
  const firstTab = tab(firstStorage, locks);
  const secondTab = tab(secondStorage, locks);

  const legacyDraft = { ...newEdit(), name: 'Previous-session recovery' };
  await saveEditDraft('copied-tab-id', legacyDraft);

  const [firstOwner, secondOwner] = await Promise.all([
    firstTab.identity.claim(),
    secondTab.identity.claim(),
  ]);
  expect(firstOwner).toBe('copied-tab-id');
  expect(secondOwner).not.toBe(firstOwner);
  expect(getEditDrafts(legacyDraft.id).find(record => record.ownerId === firstOwner)?.edit.name)
    .toBe('Previous-session recovery');

  const firstDraft = { ...legacyDraft, name: 'First tab timeline' };
  const secondDraft = { ...legacyDraft, name: 'Second tab timeline' };
  await Promise.all([
    saveEditDraft(firstOwner, firstDraft),
    saveEditDraft(secondOwner, secondDraft),
  ]);
  const records = getEditDrafts(legacyDraft.id);
  expect(records.find(record => record.ownerId === firstOwner)?.edit.name).toBe('First tab timeline');
  expect(records.find(record => record.ownerId === secondOwner)?.edit.name).toBe('Second tab timeline');
  expect(records.find(record => record.ownerId === firstOwner)?.edit.name).not.toBe(
    records.find(record => record.ownerId === secondOwner)?.edit.name,
  );

  firstTab.lifecycle.dispatchEvent(new Event('pagehide'));
  await new Promise(resolve => setTimeout(resolve, 0));
  const reloadedFirstTab = tab(firstStorage, locks);
  await expect(reloadedFirstTab.identity.claim()).resolves.toBe(firstOwner);
  const firstRecovery = getEditDrafts(legacyDraft.id).find(record => record.ownerId === firstOwner);
  expect(firstRecovery?.edit.name).toBe('First tab timeline');

  await removeEditDraft(firstRecovery!.id);
  expect(getEditDrafts(legacyDraft.id).find(record => record.ownerId === secondOwner)?.edit.name)
    .toBe('Second tab timeline');
});

test('keeps the identity lock through BFCache and releases it on a real pagehide', async () => {
  const locks = makeLockManager();
  const storageA = makeStorage({ [storageKey]: 'bfcache-tab-id' });
  const tabA = tab(storageA, locks);
  const ownerA = await tabA.identity.claim();
  const draft = { ...newEdit(), name: 'BFCache recovery' };
  await saveEditDraft(ownerA, draft);

  dispatchPageEvent(tabA.lifecycle, 'pagehide', true);
  const duplicate = tab(makeStorage({ [storageKey]: ownerA }), locks);
  const duplicateOwner = await duplicate.identity.claim();
  expect(duplicateOwner).not.toBe(ownerA);

  dispatchPageEvent(tabA.lifecycle, 'pageshow', true);
  await expect(tabA.identity.claim()).resolves.toBe(ownerA);
  expect(getEditDrafts(draft.id).find(record => record.ownerId === ownerA)?.edit.name)
    .toBe('BFCache recovery');

  for (let cycle = 0; cycle < 2; cycle++) {
    dispatchPageEvent(tabA.lifecycle, 'pagehide', true);
    const contender = tab(makeStorage({ [storageKey]: ownerA }), locks);
    expect(await contender.identity.claim()).not.toBe(ownerA);
    dispatchPageEvent(tabA.lifecycle, 'pageshow', true);
    await expect(tabA.identity.claim()).resolves.toBe(ownerA);
  }

  dispatchPageEvent(tabA.lifecycle, 'pagehide', false);
  await new Promise(resolve => setTimeout(resolve, 0));
  const afterClose = tab(makeStorage({ [storageKey]: ownerA }), locks);
  await expect(afterClose.identity.claim()).resolves.toBe(ownerA);
});

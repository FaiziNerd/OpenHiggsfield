import { newId } from '@openhiggsfield/studio-core';

const STORAGE_KEY = 'openhiggsfield.editing-room-tab';
const LOCK_PREFIX = `${STORAGE_KEY}:`;

interface TabIdentityEnvironment {
  getStorage(): Pick<Storage, 'getItem' | 'setItem'>;
  getLocks(): LockManager | undefined;
  lifecycle: Pick<EventTarget, 'addEventListener' | 'removeEventListener'>;
}

export interface EditingRoomTabIdentity {
  claim(): Promise<string>;
}

const browserEnvironment: TabIdentityEnvironment = {
  getStorage: () => window.sessionStorage,
  getLocks: () => navigator.locks,
  lifecycle: window,
};

export function createEditingRoomTabIdentity(
  environment: TabIdentityEnvironment = browserEnvironment,
): EditingRoomTabIdentity {
  let ownerId: string | undefined;
  let claiming: Promise<string> | undefined;
  let releaseLock: (() => void) | undefined;

  const release = (event: Event) => {
    if ((event as PageTransitionEvent).persisted) return;

    const unlock = releaseLock;
    releaseLock = undefined;
    if (ownerId) {
      environment.lifecycle.removeEventListener('pagehide', release);
      ownerId = undefined;
      claiming = undefined;
    }
    unlock?.();
  };

  const claim = (): Promise<string> => {
    if (ownerId) return Promise.resolve(ownerId);
    if (claiming) return claiming;

    let resolveClaim!: (id: string) => void;
    let rejectClaim!: (error: Error) => void;
    const pending = new Promise<string>((resolve, reject) => {
      resolveClaim = resolve;
      rejectClaim = reject;
    });
    claiming = pending;

    const fail = (error: unknown) => {
      if (claiming === pending) claiming = undefined;
      rejectClaim(error instanceof Error ? error : new Error(String(error)));
    };

    let storage: Pick<Storage, 'getItem' | 'setItem'>;
    let locks: LockManager | undefined;
    let savedId: string | null;
    try {
      storage = environment.getStorage();
      savedId = storage.getItem(STORAGE_KEY);
      locks = environment.getLocks();
    } catch (error) {
      fail(error);
      return pending;
    }

    if (!locks?.request) {
      fail(new Error('This browser cannot safely identify this Editing Room tab for recovery.'));
      return pending;
    }

    let attempts = 0;
    const tryClaim = (id: string) => {
      attempts++;
      void locks.request(`${LOCK_PREFIX}${id}`, { ifAvailable: true }, (lock) => {
        if (!lock) {
          if (attempts >= 8) {
            fail(new Error('Could not claim a unique Editing Room recovery identity.'));
          } else {
            tryClaim(newId('tab'));
          }
          return;
        }

        try {
          storage.setItem(STORAGE_KEY, id);
        } catch (error) {
          fail(error);
          return;
        }

        ownerId = id;
        resolveClaim(id);
        environment.lifecycle.addEventListener('pagehide', release);
        return new Promise<void>((unlock) => {
          releaseLock = unlock;
        });
      }).catch(fail);
    };

    tryClaim(savedId || newId('tab'));
    return pending;
  };

  return { claim };
}

export const editingRoomTabIdentity = createEditingRoomTabIdentity();

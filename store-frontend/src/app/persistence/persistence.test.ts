import { describe, expect, jest, test } from '@jest/globals';

import { getLocalStorage, loadSnapshot, persistOnChange } from './persistence';
import type { KeyValueStorage } from './persistence.types';

interface Snapshot {
  readonly id: string;
}

const isSnapshot = (value: unknown): value is Snapshot =>
  typeof value === 'object' &&
  value !== null &&
  typeof (value as { id?: unknown }).id === 'string';

const createStorage = (initial: Record<string, string> = {}) => {
  const data = new Map(Object.entries(initial));
  const storage: KeyValueStorage = {
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
    removeItem: (key) => void data.delete(key),
  };
  return { data, storage };
};

const createStore = (initial: string | undefined) => {
  let state = initial;
  const listeners = new Set<() => void>();
  return {
    getState: () => state,
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
    set: (next: string | undefined) => {
      state = next;
      listeners.forEach((listener) => listener());
    },
  };
};

describe('loadSnapshot', () => {
  test('returns the stored value when it has the expected shape', () => {
    const { storage } = createStorage({ key: '{"id":"abc"}' });

    expect(loadSnapshot(storage, 'key', isSnapshot)).toEqual({ id: 'abc' });
  });

  test.each([
    ['nothing is stored', {}],
    ['the text is not JSON', { key: '{oops' }],
    ['the value has another shape', { key: '{"other":1}' }],
    ['the value is null', { key: 'null' }],
  ])('returns undefined when %s', (_, initial) => {
    const { storage } = createStorage(initial);

    expect(loadSnapshot(storage, 'key', isSnapshot)).toBeUndefined();
  });

  test('returns undefined when the storage refuses to be read', () => {
    const storage: KeyValueStorage = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => undefined,
      removeItem: () => undefined,
    };

    expect(loadSnapshot(storage, 'key', isSnapshot)).toBeUndefined();
  });
});

describe('persistOnChange', () => {
  const select = (state: string | undefined) =>
    state === undefined ? undefined : { id: state };

  test('writes the selected part when it changes and removes it when it is gone', () => {
    const { data, storage } = createStorage();
    const store = createStore(undefined);
    persistOnChange(store, { storage, key: 'key', select });

    store.set('tx-1');
    expect(data.get('key')).toBe('{"id":"tx-1"}');

    store.set(undefined);
    expect(data.has('key')).toBe(false);
  });

  test('does not write again when the selected part is the same value', () => {
    const { data, storage } = createStorage();
    const store = createStore('tx-1');
    const stable = { id: 'tx-1' };
    persistOnChange(store, { storage, key: 'key', select: () => stable });

    store.set('tx-2');

    expect(data.has('key')).toBe(false);
  });

  test('keeps the app running when the storage is full', () => {
    const storage: KeyValueStorage = {
      getItem: () => null,
      setItem: () => {
        throw new Error('quota');
      },
      removeItem: () => undefined,
    };
    const store = createStore(undefined);
    persistOnChange(store, { storage, key: 'key', select });

    expect(() => store.set('tx-1')).not.toThrow();
  });

  test('stops writing once it is unsubscribed', () => {
    const { data, storage } = createStorage();
    const store = createStore(undefined);
    const stop = persistOnChange(store, { storage, key: 'key', select });

    stop();
    store.set('tx-1');

    expect(data.has('key')).toBe(false);
  });
});

describe('getLocalStorage', () => {
  test('gives the browser storage', () => {
    expect(getLocalStorage()).toBe(globalThis.localStorage);
  });

  test('gives nothing when the browser blocks the storage', () => {
    const blocked = jest
      .spyOn(globalThis, 'localStorage', 'get')
      .mockImplementation(() => {
        throw new DOMException('blocked', 'SecurityError');
      });

    expect(getLocalStorage()).toBeUndefined();
    blocked.mockRestore();
  });
});

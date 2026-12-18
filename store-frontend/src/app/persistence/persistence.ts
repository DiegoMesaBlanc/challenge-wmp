import type {
  KeyValueStorage,
  ObservableStore,
  PersistenceOptions,
} from './persistence.types';

// Storage can be missing, full or blocked by the browser. None of those may
// break the app: the progress is lost, nothing else.
const attempt = (action: () => void): void => {
  try {
    action();
  } catch {
    // Intentionally ignored, see above.
  }
};

// Reading localStorage itself can throw when the browser blocks it.
export const getLocalStorage = (): KeyValueStorage | undefined => {
  try {
    return globalThis.localStorage;
  } catch {
    return undefined;
  }
};

export const loadSnapshot = <Snapshot>(
  storage: KeyValueStorage,
  key: string,
  isSnapshot: (value: unknown) => value is Snapshot,
): Snapshot | undefined => {
  try {
    const raw = storage.getItem(key);
    if (raw === null) return undefined;
    const value: unknown = JSON.parse(raw);
    return isSnapshot(value) ? value : undefined;
  } catch {
    return undefined;
  }
};

export const persistOnChange = <State, Snapshot>(
  store: ObservableStore<State>,
  { storage, key, select }: PersistenceOptions<State, Snapshot>,
): (() => void) => {
  let last = select(store.getState());

  return store.subscribe(() => {
    const next = select(store.getState());
    if (Object.is(next, last)) return;
    last = next;

    attempt(() =>
      next === undefined
        ? storage.removeItem(key)
        : storage.setItem(key, JSON.stringify(next)),
    );
  });
};

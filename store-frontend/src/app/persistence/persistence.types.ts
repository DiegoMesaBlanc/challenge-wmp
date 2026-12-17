export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface ObservableStore<State> {
  getState(): State;
  subscribe(listener: () => void): () => void;
}

export interface PersistenceOptions<State, Snapshot> {
  readonly storage: KeyValueStorage;
  readonly key: string;
  // Picks the part of the state worth keeping, or undefined to keep nothing.
  readonly select: (state: State) => Snapshot | undefined;
}

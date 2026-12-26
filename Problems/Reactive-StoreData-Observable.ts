// Reactive StoreData Observable — (Airbnb) add, has, per-key and global listeners, unset retaining subscriptions

/**
 * Listener callback type.
 */
type Listener<T> = (value: T | undefined, key: string) => void;

/**
 * Unsubscribe function returned when subscribing.
 */
type Unsubscribe = () => void;

/**
 * Reactive key-value store with observable pattern.
 * 
 * Features:
 * - Per-key change listeners
 * - Global change listeners for any key
 * - unset(key) removes value but retains subscriptions
 * - Automatic cleanup of subscriptions
 * - TypeScript generic support for value types
 */
export class ReactiveStore<T = unknown> {
  private data: Map<string, T> = new Map();
  private keyListeners: Map<string, Set<Listener<T>>> = new Map();
  private globalListeners: Set<Listener<T>> = new Set();
  
  /**
   * Adds or updates a value in the store.
   * Notifies all relevant listeners of the change.
   * 
   * @param key - The key to set
   * @param value - The value to store
   */
  add(key: string, value: T): void {
    this.data.set(key, value);
    this.notifyListeners(key, value);
  }
  
  /**
   * Alias for add - sets a value in the store.
   */
  set(key: string, value: T): void {
    this.add(key, value);
  }
  
  /**
   * Gets a value from the store.
   * 
   * @param key - The key to retrieve
   * @returns The value or undefined if not found
   */
  get(key: string): T | undefined {
    return this.data.get(key);
  }
  
  /**
   * Checks if a key exists in the store.
   * 
   * @param key - The key to check
   * @returns True if the key exists
   */
  has(key: string): boolean {
    return this.data.has(key);
  }
  
  /**
   * Removes a value from the store but retains subscriptions.
   * This allows listeners to be notified when the key is set again.
   * Listeners are notified with undefined when the key is unset.
   * 
   * @param key - The key to unset
   * @returns True if the key was present and removed
   */
  unset(key: string): boolean {
    const existed = this.data.delete(key);
    if (existed) {
      // Notify listeners that the value is now undefined
      this.notifyListeners(key, undefined);
    }
    return existed;
  }
  
  /**
   * Removes a value and its subscriptions.
   * Unlike unset, this completely removes the key's listeners.
   * 
   * @param key - The key to delete
   * @returns True if the key was present
   */
  delete(key: string): boolean {
    const existed = this.data.delete(key);
    this.keyListeners.delete(key);
    if (existed) {
      // Notify global listeners only since key listeners are removed
      this.notifyGlobalListeners(key, undefined);
    }
    return existed;
  }
  
  /**
   * Subscribes to changes for a specific key.
   * The listener is called immediately with the current value (if any),
   * and whenever the value changes.
   * 
   * @param key - The key to watch
   * @param listener - Callback function
   * @returns Unsubscribe function
   */
  subscribe(key: string, listener: Listener<T>): Unsubscribe {
    if (!this.keyListeners.has(key)) {
      this.keyListeners.set(key, new Set());
    }
    
    this.keyListeners.get(key)!.add(listener);
    
    // Call immediately with current value
    const currentValue = this.data.get(key);
    listener(currentValue, key);
    
    // Return unsubscribe function
    return () => {
      this.keyListeners.get(key)?.delete(listener);
    };
  }
  
  /**
   * Subscribes to changes for any key in the store.
   * The listener is called whenever any value changes.
   * 
   * @param listener - Callback function receiving value and key
   * @returns Unsubscribe function
   */
  subscribeAll(listener: Listener<T>): Unsubscribe {
    this.globalListeners.add(listener);
    
    // Return unsubscribe function
    return () => {
      this.globalListeners.delete(listener);
    };
  }
  
  /**
   * Subscribes to multiple keys at once.
   * Returns a single unsubscribe function that removes all subscriptions.
   * 
   * @param keys - Array of keys to watch
   * @param listener - Callback function
   * @returns Unsubscribe function for all subscriptions
   */
  subscribeMany(keys: string[], listener: Listener<T>): Unsubscribe {
    const unsubscribes = keys.map(key => this.subscribe(key, listener));
    
    return () => {
      unsubscribes.forEach(unsub => unsub());
    };
  }
  
  /**
   * Notifies all relevant listeners of a change.
   */
  private notifyListeners(key: string, value: T | undefined): void {
    // Notify key-specific listeners
    const keyListeners = this.keyListeners.get(key);
    if (keyListeners) {
      for (const listener of keyListeners) {
        try {
          listener(value, key);
        } catch (error) {
          console.error('Error in store listener:', error);
        }
      }
    }
    
    // Notify global listeners
    this.notifyGlobalListeners(key, value);
  }
  
  /**
   * Notifies only global listeners.
   */
  private notifyGlobalListeners(key: string, value: T | undefined): void {
    for (const listener of this.globalListeners) {
      try {
        listener(value, key);
      } catch (error) {
        console.error('Error in global store listener:', error);
      }
    }
  }
  
  /**
   * Gets all keys in the store.
   */
  keys(): string[] {
    return Array.from(this.data.keys());
  }
  
  /**
   * Gets all values in the store.
   */
  values(): T[] {
    return Array.from(this.data.values());
  }
  
  /**
   * Gets all entries as [key, value] pairs.
   */
  entries(): Array<[string, T]> {
    return Array.from(this.data.entries());
  }
  
  /**
   * Returns the number of items in the store.
   */
  get size(): number {
    return this.data.size;
  }
  
  /**
   * Clears all data and subscriptions.
   */
  clear(): void {
    this.data.clear();
    this.keyListeners.clear();
    this.globalListeners.clear();
  }
  
  /**
   * Clears all data but retains subscriptions.
   * Notifies all listeners with undefined values.
   */
  clearData(): void {
    const keys = this.keys();
    for (const key of keys) {
      this.unset(key);
    }
  }
}

/**
 * Creates a computed/derived store value that updates when dependencies change.
 * Similar to computed properties in Vue or derived stores in Svelte.
 */
export function computed<T, R>(
  store: ReactiveStore<T>,
  keys: string[],
  compute: (values: Map<string, T | undefined>) => R
): { get: () => R; subscribe: (listener: (value: R) => void) => Unsubscribe } {
  let cachedValue: R;
  const listeners: Set<(value: R) => void> = new Set();
  
  // Compute initial value
  function recompute(): void {
    const values = new Map<string, T | undefined>();
    for (const key of keys) {
      values.set(key, store.get(key));
    }
    cachedValue = compute(values);
    
    // Notify listeners
    for (const listener of listeners) {
      listener(cachedValue);
    }
  }
  
  // Subscribe to all dependency keys
  const unsubscribe = store.subscribeMany(keys, () => recompute());
  
  // Initial computation
  const initialValues = new Map<string, T | undefined>();
  for (const key of keys) {
    initialValues.set(key, store.get(key));
  }
  cachedValue = compute(initialValues);
  
  return {
    get: () => cachedValue,
    subscribe: (listener: (value: R) => void): Unsubscribe => {
      listeners.add(listener);
      listener(cachedValue); // Call immediately
      return () => listeners.delete(listener);
    }
  };
}

/**
 * Creates a store with built-in action methods for state management.
 * Similar to Redux or Zustand patterns.
 */
export function createStore<S extends Record<string, unknown>>(
  initialState: S
): {
  getState: () => S;
  setState: (partial: Partial<S>) => void;
  subscribe: (listener: (state: S) => void) => Unsubscribe;
} {
  let state = { ...initialState };
  const listeners = new Set<(state: S) => void>();
  
  return {
    getState: () => ({ ...state }),
    
    setState: (partial: Partial<S>) => {
      state = { ...state, ...partial };
      for (const listener of listeners) {
        listener({ ...state });
      }
    },
    
    subscribe: (listener: (state: S) => void): Unsubscribe => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    }
  };
}

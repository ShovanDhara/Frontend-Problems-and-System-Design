// Transactional Key-Value Store — (Rippling) get/set/delete with begin, commit, rollback, and nested transactions

/**
 * Represents an operation in a transaction.
 */
interface TransactionOperation {
  type: 'set' | 'delete';
  key: string;
  value?: unknown;
  previousValue?: unknown;
  hadKey: boolean;
}

/**
 * Represents a single transaction level.
 */
interface Transaction {
  operations: TransactionOperation[];
  snapshot: Map<string, unknown>;
}

/**
 * Transactional key-value store with support for:
 * - Basic get/set/delete operations
 * - Transactions with begin/commit/rollback
 * - Nested transactions (savepoints)
 * - Automatic rollback on error
 */
export class TransactionalKVStore<V = unknown> {
  private data: Map<string, V> = new Map();
  private transactions: Transaction[] = [];

  /**
   * Gets a value from the store.
   * Returns the value from the current transaction context if in a transaction.
   */
  get(key: string): V | undefined {
    return this.data.get(key);
  }

  /**
   * Sets a value in the store.
   * If in a transaction, the change can be rolled back.
   */
  set(key: string, value: V): void {
    if (this.transactions.length > 0) {
      // Record operation for potential rollback
      const currentTransaction = this.transactions[this.transactions.length - 1];
      currentTransaction.operations.push({
        type: 'set',
        key,
        value,
        previousValue: this.data.get(key),
        hadKey: this.data.has(key)
      });
    }
    
    this.data.set(key, value);
  }

  /**
   * Deletes a key from the store.
   * If in a transaction, the deletion can be rolled back.
   */
  delete(key: string): boolean {
    const hadKey = this.data.has(key);
    
    if (this.transactions.length > 0 && hadKey) {
      const currentTransaction = this.transactions[this.transactions.length - 1];
      currentTransaction.operations.push({
        type: 'delete',
        key,
        previousValue: this.data.get(key),
        hadKey: true
      });
    }
    
    return this.data.delete(key);
  }

  /**
   * Checks if a key exists in the store.
   */
  has(key: string): boolean {
    return this.data.has(key);
  }

  /**
   * Begins a new transaction.
   * Transactions can be nested - each begin creates a new savepoint.
   */
  begin(): void {
    // Create a snapshot of current state for this transaction level
    const snapshot = new Map(this.data);
    
    this.transactions.push({
      operations: [],
      snapshot
    });
  }

  /**
   * Commits the current transaction.
   * Changes become permanent (or part of the parent transaction if nested).
   * 
   * @throws Error if no transaction is in progress
   */
  commit(): void {
    if (this.transactions.length === 0) {
      throw new Error('No transaction to commit');
    }

    const committed = this.transactions.pop()!;

    // If there's a parent transaction, merge operations into it
    if (this.transactions.length > 0) {
      const parent = this.transactions[this.transactions.length - 1];
      parent.operations.push(...committed.operations);
    }
    
    // Changes are already applied to this.data, so nothing else to do
  }

  /**
   * Rolls back the current transaction.
   * All changes since begin() are undone.
   * 
   * @throws Error if no transaction is in progress
   */
  rollback(): void {
    if (this.transactions.length === 0) {
      throw new Error('No transaction to rollback');
    }

    const transaction = this.transactions.pop()!;

    // Restore from snapshot
    this.data = new Map(transaction.snapshot) as Map<string, V>;
  }

  /**
   * Returns whether a transaction is currently in progress.
   */
  get inTransaction(): boolean {
    return this.transactions.length > 0;
  }

  /**
   * Returns the current transaction nesting depth.
   */
  get transactionDepth(): number {
    return this.transactions.length;
  }

  /**
   * Executes a function within a transaction.
   * Automatically commits on success, rolls back on error.
   */
  async transaction<T>(fn: () => T | Promise<T>): Promise<T> {
    this.begin();
    
    try {
      const result = await fn();
      this.commit();
      return result;
    } catch (error) {
      this.rollback();
      throw error;
    }
  }

  /**
   * Returns all keys in the store.
   */
  keys(): string[] {
    return Array.from(this.data.keys());
  }

  /**
   * Returns all values in the store.
   */
  values(): V[] {
    return Array.from(this.data.values());
  }

  /**
   * Returns all entries as [key, value] pairs.
   */
  entries(): Array<[string, V]> {
    return Array.from(this.data.entries());
  }

  /**
   * Returns the number of entries in the store.
   */
  get size(): number {
    return this.data.size;
  }

  /**
   * Clears all data from the store.
   * If in a transaction, this can be rolled back.
   */
  clear(): void {
    if (this.transactions.length > 0) {
      // Record all current entries for potential rollback
      const currentTransaction = this.transactions[this.transactions.length - 1];
      for (const [key, value] of this.data) {
        currentTransaction.operations.push({
          type: 'delete',
          key,
          previousValue: value,
          hadKey: true
        });
      }
    }
    
    this.data.clear();
  }
}

/**
 * Alternative implementation using command pattern for undo operations.
 * This approach stores explicit undo commands rather than snapshots.
 */
export class CommandBasedKVStore<V = unknown> {
  private data: Map<string, V> = new Map();
  private undoStacks: Array<Array<() => void>> = [];

  get(key: string): V | undefined {
    return this.data.get(key);
  }

  set(key: string, value: V): void {
    if (this.undoStacks.length > 0) {
      const previousValue = this.data.get(key);
      const hadKey = this.data.has(key);
      
      // Create undo command
      const undoStack = this.undoStacks[this.undoStacks.length - 1];
      undoStack.push(() => {
        if (hadKey) {
          this.data.set(key, previousValue!);
        } else {
          this.data.delete(key);
        }
      });
    }
    
    this.data.set(key, value);
  }

  delete(key: string): boolean {
    if (!this.data.has(key)) {
      return false;
    }

    if (this.undoStacks.length > 0) {
      const previousValue = this.data.get(key);
      
      const undoStack = this.undoStacks[this.undoStacks.length - 1];
      undoStack.push(() => {
        this.data.set(key, previousValue!);
      });
    }
    
    return this.data.delete(key);
  }

  has(key: string): boolean {
    return this.data.has(key);
  }

  begin(): void {
    this.undoStacks.push([]);
  }

  commit(): void {
    if (this.undoStacks.length === 0) {
      throw new Error('No transaction to commit');
    }

    const committed = this.undoStacks.pop()!;

    // If nested, merge undo commands into parent
    if (this.undoStacks.length > 0) {
      const parent = this.undoStacks[this.undoStacks.length - 1];
      parent.push(...committed);
    }
    // Otherwise, just discard the undo commands (changes are permanent)
  }

  rollback(): void {
    if (this.undoStacks.length === 0) {
      throw new Error('No transaction to rollback');
    }

    const undoCommands = this.undoStacks.pop()!;

    // Execute undo commands in reverse order
    for (let i = undoCommands.length - 1; i >= 0; i--) {
      undoCommands[i]();
    }
  }

  get inTransaction(): boolean {
    return this.undoStacks.length > 0;
  }

  get transactionDepth(): number {
    return this.undoStacks.length;
  }

  async transaction<T>(fn: () => T | Promise<T>): Promise<T> {
    this.begin();
    
    try {
      const result = await fn();
      this.commit();
      return result;
    } catch (error) {
      this.rollback();
      throw error;
    }
  }

  get size(): number {
    return this.data.size;
  }
}

/**
 * Utility to create a typed store with specific key/value types.
 */
export function createTypedStore<K extends string, V>(): TransactionalKVStore<V> & {
  get(key: K): V | undefined;
  set(key: K, value: V): void;
  delete(key: K): boolean;
  has(key: K): boolean;
} {
  return new TransactionalKVStore<V>() as TransactionalKVStore<V> & {
    get(key: K): V | undefined;
    set(key: K, value: V): void;
    delete(key: K): boolean;
    has(key: K): boolean;
  };
}

// Undo/Redo History Manager — Generic Stack with Bounded Capacity and Grouped Transactions

/**
 * Represents a snapshot of state at a point in time.
 * Generic type T allows this to work with any state shape.
 */
interface HistoryEntry<T> {
  state: T;
  timestamp: number;
  /** Optional label for debugging/display */
  label?: string;
}

/**
 * Options for the history manager.
 */
interface HistoryManagerOptions {
  /** Maximum number of undo states to keep (default: 100) */
  maxHistory?: number;
  /** If true, groups rapid changes into single undo steps */
  groupingEnabled?: boolean;
  /** Milliseconds within which changes are grouped (default: 300) */
  groupingInterval?: number;
}

/**
 * Generic Undo/Redo History Manager with bounded capacity and transaction grouping.
 * 
 * Features:
 * - Generic state type for flexibility
 * - Bounded history to prevent memory leaks
 * - Transaction grouping for rapid successive changes
 * - Clear separation between undo and redo stacks
 */
export class HistoryManager<T> {
  private undoStack: HistoryEntry<T>[] = [];
  private redoStack: HistoryEntry<T>[] = [];
  private currentState: T;
  private maxHistory: number;
  private groupingEnabled: boolean;
  private groupingInterval: number;
  private lastPushTime: number = 0;
  private isInTransaction: boolean = false;
  private transactionStartState: T | null = null;
  
  constructor(initialState: T, options: HistoryManagerOptions = {}) {
    this.currentState = initialState;
    this.maxHistory = options.maxHistory ?? 100;
    this.groupingEnabled = options.groupingEnabled ?? false;
    this.groupingInterval = options.groupingInterval ?? 300;
  }
  
  /**
   * Returns the current state.
   */
  getState(): T {
    return this.currentState;
  }
  
  /**
   * Pushes a new state onto the history.
   * Clears the redo stack since we're branching from current point.
   * 
   * @param newState - The new state to record
   * @param label - Optional label for this state change
   */
  push(newState: T, label?: string): void {
    const now = Date.now();
    
    // If in a transaction, don't push to undo stack yet
    if (this.isInTransaction) {
      this.currentState = newState;
      return;
    }
    
    // Check if we should group this change with the previous one
    if (this.groupingEnabled && now - this.lastPushTime < this.groupingInterval) {
      // Update current state without adding to undo stack
      this.currentState = newState;
      this.lastPushTime = now;
      return;
    }
    
    // Push current state to undo stack before updating
    this.undoStack.push({
      state: this.currentState,
      timestamp: now,
      label
    });
    
    // Enforce max history limit
    if (this.undoStack.length > this.maxHistory) {
      this.undoStack.shift(); // Remove oldest entry
    }
    
    // Clear redo stack - we're on a new branch
    this.redoStack = [];
    
    // Update current state
    this.currentState = newState;
    this.lastPushTime = now;
  }
  
  /**
   * Undoes the last change, returning to previous state.
   * 
   * @returns The previous state, or current state if nothing to undo
   */
  undo(): T {
    if (this.undoStack.length === 0) {
      return this.currentState;
    }
    
    // Push current state to redo stack
    this.redoStack.push({
      state: this.currentState,
      timestamp: Date.now()
    });
    
    // Pop previous state from undo stack
    const previousEntry = this.undoStack.pop()!;
    this.currentState = previousEntry.state;
    
    return this.currentState;
  }
  
  /**
   * Redoes a previously undone change.
   * 
   * @returns The restored state, or current state if nothing to redo
   */
  redo(): T {
    if (this.redoStack.length === 0) {
      return this.currentState;
    }
    
    // Push current state to undo stack
    this.undoStack.push({
      state: this.currentState,
      timestamp: Date.now()
    });
    
    // Pop next state from redo stack
    const nextEntry = this.redoStack.pop()!;
    this.currentState = nextEntry.state;
    
    return this.currentState;
  }
  
  /**
   * Checks if undo is available.
   */
  canUndo(): boolean {
    return this.undoStack.length > 0;
  }
  
  /**
   * Checks if redo is available.
   */
  canRedo(): boolean {
    return this.redoStack.length > 0;
  }
  
  /**
   * Returns the number of available undo steps.
   */
  undoCount(): number {
    return this.undoStack.length;
  }
  
  /**
   * Returns the number of available redo steps.
   */
  redoCount(): number {
    return this.redoStack.length;
  }
  
  /**
   * Begins a transaction - all changes until commit are grouped as one undo step.
   * Useful for complex operations that should be undone atomically.
   */
  beginTransaction(): void {
    if (this.isInTransaction) {
      throw new Error('Transaction already in progress');
    }
    this.isInTransaction = true;
    this.transactionStartState = this.currentState;
  }
  
  /**
   * Commits the current transaction, creating a single undo entry for all changes.
   */
  commitTransaction(label?: string): void {
    if (!this.isInTransaction) {
      throw new Error('No transaction in progress');
    }
    
    // Only push if state actually changed
    if (this.transactionStartState !== this.currentState) {
      this.undoStack.push({
        state: this.transactionStartState!,
        timestamp: Date.now(),
        label
      });
      
      if (this.undoStack.length > this.maxHistory) {
        this.undoStack.shift();
      }
      
      this.redoStack = [];
    }
    
    this.isInTransaction = false;
    this.transactionStartState = null;
  }
  
  /**
   * Rolls back the current transaction, restoring the state before it began.
   */
  rollbackTransaction(): void {
    if (!this.isInTransaction) {
      throw new Error('No transaction in progress');
    }
    
    this.currentState = this.transactionStartState!;
    this.isInTransaction = false;
    this.transactionStartState = null;
  }
  
  /**
   * Clears all history (both undo and redo stacks).
   */
  clearHistory(): void {
    this.undoStack = [];
    this.redoStack = [];
  }
  
  /**
   * Resets to a new initial state, clearing all history.
   */
  reset(newState: T): void {
    this.currentState = newState;
    this.clearHistory();
  }
  
  /**
   * Gets labels/descriptions of available undo actions for display.
   */
  getUndoLabels(): (string | undefined)[] {
    return this.undoStack.map(entry => entry.label).reverse();
  }
  
  /**
   * Gets labels/descriptions of available redo actions for display.
   */
  getRedoLabels(): (string | undefined)[] {
    return this.redoStack.map(entry => entry.label).reverse();
  }
}

/**
 * Command pattern-based history for more complex scenarios.
 * Each command knows how to execute and undo itself.
 */
interface Command<T> {
  execute(state: T): T;
  undo(state: T): T;
  label?: string;
}

/**
 * History manager using the Command pattern.
 * Useful when undo/redo logic varies per action type.
 */
export class CommandHistoryManager<T> {
  private state: T;
  private executedCommands: Command<T>[] = [];
  private undoneCommands: Command<T>[] = [];
  private maxHistory: number;
  
  constructor(initialState: T, maxHistory: number = 100) {
    this.state = initialState;
    this.maxHistory = maxHistory;
  }
  
  getState(): T {
    return this.state;
  }
  
  /**
   * Executes a command and adds it to history.
   */
  execute(command: Command<T>): T {
    this.state = command.execute(this.state);
    this.executedCommands.push(command);
    
    if (this.executedCommands.length > this.maxHistory) {
      this.executedCommands.shift();
    }
    
    // Clear redo stack on new action
    this.undoneCommands = [];
    
    return this.state;
  }
  
  /**
   * Undoes the last command.
   */
  undo(): T {
    const command = this.executedCommands.pop();
    if (command) {
      this.state = command.undo(this.state);
      this.undoneCommands.push(command);
    }
    return this.state;
  }
  
  /**
   * Redoes the last undone command.
   */
  redo(): T {
    const command = this.undoneCommands.pop();
    if (command) {
      this.state = command.execute(this.state);
      this.executedCommands.push(command);
    }
    return this.state;
  }
  
  canUndo(): boolean {
    return this.executedCommands.length > 0;
  }
  
  canRedo(): boolean {
    return this.undoneCommands.length > 0;
  }
}

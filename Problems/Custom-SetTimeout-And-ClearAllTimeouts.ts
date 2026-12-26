// Custom setTimeout and clearAllTimeouts — (Meta) Custom timer management with automatic GC of completed timers

/**
 * Custom timeout manager that provides setTimeout-like functionality
 * with the ability to clear all timeouts and automatic cleanup.
 * 
 * Features:
 * - Custom setTimeout/clearTimeout implementation
 * - clearAllTimeouts() to cancel all pending timers
 * - Automatic garbage collection of completed timers
 * - Timer IDs for individual cancellation
 */
class TimeoutManager {
  private timers: Map<number, ReturnType<typeof setTimeout>> = new Map();
  private nextId: number = 1;

  /**
   * Sets a timeout that calls the callback after the specified delay.
   * Returns a timer ID that can be used to cancel the timeout.
   */
  setTimeout(callback: () => void, delay: number): number {
    const id = this.nextId++;

    const nativeTimerId = setTimeout(() => {
      // Execute the callback
      callback();
      // Auto-cleanup: remove from map after execution
      this.timers.delete(id);
    }, delay);

    this.timers.set(id, nativeTimerId);
    return id;
  }

  /**
   * Clears a specific timeout by its ID.
   * Returns true if the timeout was found and cleared.
   */
  clearTimeout(id: number): boolean {
    const nativeTimerId = this.timers.get(id);
    
    if (nativeTimerId !== undefined) {
      clearTimeout(nativeTimerId);
      this.timers.delete(id);
      return true;
    }
    
    return false;
  }

  /**
   * Clears all pending timeouts.
   * Returns the number of timeouts that were cleared.
   */
  clearAllTimeouts(): number {
    const count = this.timers.size;
    
    for (const nativeTimerId of this.timers.values()) {
      clearTimeout(nativeTimerId);
    }
    
    this.timers.clear();
    return count;
  }

  /**
   * Returns the number of pending timeouts.
   */
  get pendingCount(): number {
    return this.timers.size;
  }

  /**
   * Returns all pending timer IDs.
   */
  getPendingIds(): number[] {
    return Array.from(this.timers.keys());
  }
}

// Global instance for module-level usage
const globalTimeoutManager = new TimeoutManager();

/**
 * Custom setTimeout function.
 * Use this instead of native setTimeout when you need clearAllTimeouts capability.
 */
export function customSetTimeout(callback: () => void, delay: number): number {
  return globalTimeoutManager.setTimeout(callback, delay);
}

/**
 * Custom clearTimeout function.
 * Clears a timeout set with customSetTimeout.
 */
export function customClearTimeout(id: number): boolean {
  return globalTimeoutManager.clearTimeout(id);
}

/**
 * Clears all timeouts set with customSetTimeout.
 * Returns the number of timeouts cleared.
 */
export function clearAllTimeouts(): number {
  return globalTimeoutManager.clearAllTimeouts();
}

/**
 * Returns the number of pending timeouts.
 */
export function getPendingTimeoutCount(): number {
  return globalTimeoutManager.pendingCount;
}

/**
 * Creates a new isolated timeout manager.
 * Useful when you want separate timeout contexts.
 */
export function createTimeoutManager(): TimeoutManager {
  return new TimeoutManager();
}

/**
 * Extended timeout manager with interval support.
 */
class ExtendedTimerManager {
  private timeouts: Map<number, ReturnType<typeof setTimeout>> = new Map();
  private intervals: Map<number, ReturnType<typeof setInterval>> = new Map();
  private nextTimeoutId: number = 1;
  private nextIntervalId: number = 1;

  /**
   * Sets a timeout.
   */
  setTimeout(callback: () => void, delay: number): number {
    const id = this.nextTimeoutId++;

    const nativeId = setTimeout(() => {
      callback();
      this.timeouts.delete(id);
    }, delay);

    this.timeouts.set(id, nativeId);
    return id;
  }

  /**
   * Clears a specific timeout.
   */
  clearTimeout(id: number): boolean {
    const nativeId = this.timeouts.get(id);
    if (nativeId !== undefined) {
      clearTimeout(nativeId);
      this.timeouts.delete(id);
      return true;
    }
    return false;
  }

  /**
   * Sets an interval.
   */
  setInterval(callback: () => void, delay: number): number {
    const id = this.nextIntervalId++;
    const nativeId = setInterval(callback, delay);
    this.intervals.set(id, nativeId);
    return id;
  }

  /**
   * Clears a specific interval.
   */
  clearInterval(id: number): boolean {
    const nativeId = this.intervals.get(id);
    if (nativeId !== undefined) {
      clearInterval(nativeId);
      this.intervals.delete(id);
      return true;
    }
    return false;
  }

  /**
   * Clears all timeouts.
   */
  clearAllTimeouts(): number {
    const count = this.timeouts.size;
    for (const nativeId of this.timeouts.values()) {
      clearTimeout(nativeId);
    }
    this.timeouts.clear();
    return count;
  }

  /**
   * Clears all intervals.
   */
  clearAllIntervals(): number {
    const count = this.intervals.size;
    for (const nativeId of this.intervals.values()) {
      clearInterval(nativeId);
    }
    this.intervals.clear();
    return count;
  }

  /**
   * Clears all timers (both timeouts and intervals).
   */
  clearAll(): { timeouts: number; intervals: number } {
    return {
      timeouts: this.clearAllTimeouts(),
      intervals: this.clearAllIntervals()
    };
  }

  get pendingTimeouts(): number {
    return this.timeouts.size;
  }

  get pendingIntervals(): number {
    return this.intervals.size;
  }
}

/**
 * Creates an extended timer manager with both timeout and interval support.
 */
export function createExtendedTimerManager(): ExtendedTimerManager {
  return new ExtendedTimerManager();
}

/**
 * Promisified setTimeout that can be cancelled.
 */
export function delay(ms: number): { promise: Promise<void>; cancel: () => void } {
  let timerId: ReturnType<typeof setTimeout>;
  let rejectFn: (reason: Error) => void;

  const promise = new Promise<void>((resolve, reject) => {
    rejectFn = reject;
    timerId = setTimeout(resolve, ms);
  });

  return {
    promise,
    cancel: () => {
      clearTimeout(timerId);
      rejectFn(new Error('Timer cancelled'));
    }
  };
}

/**
 * Creates a debounced timeout that resets on each call.
 */
export function createDebouncedTimeout(
  callback: () => void,
  delay: number
): { trigger: () => void; cancel: () => void } {
  let timerId: ReturnType<typeof setTimeout> | null = null;

  return {
    trigger: () => {
      if (timerId !== null) {
        clearTimeout(timerId);
      }
      timerId = setTimeout(() => {
        timerId = null;
        callback();
      }, delay);
    },
    cancel: () => {
      if (timerId !== null) {
        clearTimeout(timerId);
        timerId = null;
      }
    }
  };
}

/**
 * Creates a timeout that calls different callbacks based on whether
 * it completes or is cancelled.
 */
export function createCallbackTimeout(
  onComplete: () => void,
  onCancel: () => void,
  delay: number
): { cancel: () => void } {
  let cancelled = false;

  const timerId = setTimeout(() => {
    if (!cancelled) {
      onComplete();
    }
  }, delay);

  return {
    cancel: () => {
      if (!cancelled) {
        cancelled = true;
        clearTimeout(timerId);
        onCancel();
      }
    }
  };
}

// Export the TimeoutManager class for direct instantiation
export { TimeoutManager, ExtendedTimerManager };

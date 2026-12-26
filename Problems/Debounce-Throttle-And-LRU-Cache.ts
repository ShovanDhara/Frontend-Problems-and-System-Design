// Debounce, Throttle, and LRU Cache — With Leading/Trailing Options, Cancel/Flush, and Optional TTL

/**
 * Options for the debounce function.
 */
interface DebounceOptions {
  /** If true, invoke on the leading edge of the timeout */
  leading?: boolean;
  /** If true, invoke on the trailing edge of the timeout (default: true) */
  trailing?: boolean;
}

/**
 * Interface for the debounced function with control methods.
 */
interface DebouncedFunction<T extends (...args: unknown[]) => unknown> {
  (...args: Parameters<T>): void;
  /** Cancels any pending invocation */
  cancel: () => void;
  /** Immediately invokes any pending invocation */
  flush: () => void;
  /** Returns true if there's a pending invocation */
  pending: () => boolean;
}

/**
 * Creates a debounced version of a function that delays invocation until
 * after `wait` milliseconds have elapsed since the last call.
 * 
 * Use cases: Search input (wait for user to stop typing), window resize handlers
 * 
 * @param fn - The function to debounce
 * @param wait - Milliseconds to wait before invoking
 * @param options - Optional leading/trailing edge configuration
 * @returns Debounced function with cancel and flush methods
 */
export function debounce<T extends (...args: unknown[]) => unknown>(
  fn: T,
  wait: number,
  options: DebounceOptions = {}
): DebouncedFunction<T> {
  const { leading = false, trailing = true } = options;
  
  let timeoutId: ReturnType<typeof setTimeout> | null = null;
  let lastArgs: Parameters<T> | null = null;
  let lastThis: unknown = null;
  let lastCallTime: number | undefined;
  let lastInvokeTime = 0;
  
  // Invoke the function and reset state
  function invokeFunc(): void {
    const args = lastArgs;
    const thisArg = lastThis;
    
    lastArgs = null;
    lastThis = null;
    lastInvokeTime = Date.now();
    
    if (args) {
      fn.apply(thisArg, args);
    }
  }
  
  // Start or restart the timer
  function startTimer(pendingFunc: () => void, waitTime: number): void {
    if (timeoutId !== null) {
      clearTimeout(timeoutId);
    }
    timeoutId = setTimeout(pendingFunc, waitTime);
  }
  
  // Handle timeout expiration
  function timerExpired(): void {
    const time = Date.now();
    
    if (shouldInvoke(time)) {
      return trailingEdge();
    }
    
    // Restart the timer for the remaining time
    const timeSinceLastCall = time - (lastCallTime ?? 0);
    const remainingWait = wait - timeSinceLastCall;
    startTimer(timerExpired, remainingWait);
  }
  
  // Handle trailing edge invocation
  function trailingEdge(): void {
    timeoutId = null;
    
    // Only invoke if we have saved args (meaning debounced was called)
    if (trailing && lastArgs) {
      invokeFunc();
    } else {
      lastArgs = null;
      lastThis = null;
    }
  }
  
  // Check if we should invoke now
  function shouldInvoke(time: number): boolean {
    const timeSinceLastCall = lastCallTime === undefined ? wait : time - lastCallTime;
    const timeSinceLastInvoke = time - lastInvokeTime;
    
    // Either first call, or enough time has passed
    return (
      lastCallTime === undefined ||
      timeSinceLastCall >= wait ||
      timeSinceLastCall < 0 ||
      timeSinceLastInvoke >= wait
    );
  }
  
  // Handle leading edge invocation
  function leadingEdge(time: number): void {
    lastInvokeTime = time;
    startTimer(timerExpired, wait);
    
    if (leading) {
      invokeFunc();
    }
  }
  
  // The debounced function
  function debounced(this: unknown, ...args: Parameters<T>): void {
    const time = Date.now();
    const isInvoking = shouldInvoke(time);
    
    lastArgs = args;
    lastThis = this;
    lastCallTime = time;
    
    if (isInvoking) {
      if (timeoutId === null) {
        leadingEdge(time);
        return;
      }
    }
    
    if (timeoutId === null) {
      startTimer(timerExpired, wait);
    }
  }
  
  // Cancel any pending invocation
  debounced.cancel = function(): void {
    if (timeoutId !== null) {
      clearTimeout(timeoutId);
      timeoutId = null;
    }
    lastArgs = null;
    lastThis = null;
    lastCallTime = undefined;
  };
  
  // Immediately invoke if pending
  debounced.flush = function(): void {
    if (timeoutId !== null && lastArgs) {
      invokeFunc();
      debounced.cancel();
    }
  };
  
  // Check if there's a pending invocation
  debounced.pending = function(): boolean {
    return timeoutId !== null;
  };
  
  return debounced;
}

/**
 * Options for the throttle function.
 */
interface ThrottleOptions {
  /** If true, invoke on the leading edge (default: true) */
  leading?: boolean;
  /** If true, invoke on the trailing edge (default: true) */
  trailing?: boolean;
}

/**
 * Creates a throttled version of a function that only invokes at most
 * once per `wait` milliseconds.
 * 
 * Use cases: Scroll handlers, mouse move handlers, rate-limiting API calls
 * 
 * @param fn - The function to throttle
 * @param wait - Minimum milliseconds between invocations
 * @param options - Optional leading/trailing edge configuration
 * @returns Throttled function
 */
export function throttle<T extends (...args: unknown[]) => unknown>(
  fn: T,
  wait: number,
  options: ThrottleOptions = {}
): DebouncedFunction<T> {
  const { leading = true, trailing = true } = options;
  
  let lastArgs: Parameters<T> | null = null;
  let lastThis: unknown = null;
  let timeoutId: ReturnType<typeof setTimeout> | null = null;
  let lastInvokeTime = 0;
  
  function invokeFunc(): void {
    const args = lastArgs;
    const thisArg = lastThis;
    
    lastArgs = null;
    lastThis = null;
    lastInvokeTime = Date.now();
    
    if (args) {
      fn.apply(thisArg, args);
    }
  }
  
  function trailingEdge(): void {
    timeoutId = null;
    if (trailing && lastArgs) {
      invokeFunc();
    }
  }
  
  function throttled(this: unknown, ...args: Parameters<T>): void {
    const now = Date.now();
    const timeSinceLastInvoke = now - lastInvokeTime;
    
    lastArgs = args;
    lastThis = this;
    
    // First call or enough time has passed
    if (lastInvokeTime === 0 || timeSinceLastInvoke >= wait) {
      if (timeoutId !== null) {
        clearTimeout(timeoutId);
        timeoutId = null;
      }
      
      if (leading) {
        invokeFunc();
      } else {
        lastInvokeTime = now;
      }
      
      // Schedule trailing edge if needed
      if (trailing) {
        timeoutId = setTimeout(trailingEdge, wait);
      }
    } else if (timeoutId === null && trailing) {
      // Schedule trailing edge for remaining time
      const remainingWait = wait - timeSinceLastInvoke;
      timeoutId = setTimeout(trailingEdge, remainingWait);
    }
  }
  
  throttled.cancel = function(): void {
    if (timeoutId !== null) {
      clearTimeout(timeoutId);
      timeoutId = null;
    }
    lastArgs = null;
    lastThis = null;
    lastInvokeTime = 0;
  };
  
  throttled.flush = function(): void {
    if (lastArgs) {
      invokeFunc();
      throttled.cancel();
    }
  };
  
  throttled.pending = function(): boolean {
    return timeoutId !== null;
  };
  
  return throttled;
}

/**
 * Options for LRU Cache.
 */
interface LRUCacheOptions {
  /** Maximum number of items in cache */
  maxSize: number;
  /** Optional time-to-live in milliseconds */
  ttl?: number;
}

/**
 * Node in the doubly-linked list for LRU tracking.
 */
interface LRUNode<K, V> {
  key: K;
  value: V;
  prev: LRUNode<K, V> | null;
  next: LRUNode<K, V> | null;
  /** Timestamp when this entry was last accessed/set */
  timestamp: number;
}

/**
 * LRU (Least Recently Used) Cache with O(1) get and set operations.
 * Uses a Map for O(1) lookups and a doubly-linked list for O(1) order updates.
 * 
 * Optional TTL (time-to-live) causes entries to expire after a set duration.
 */
export class LRUCache<K, V> {
  private maxSize: number;
  private ttl: number | undefined;
  private cache: Map<K, LRUNode<K, V>>;
  private head: LRUNode<K, V> | null = null; // Most recently used
  private tail: LRUNode<K, V> | null = null; // Least recently used
  
  constructor(options: LRUCacheOptions) {
    this.maxSize = options.maxSize;
    this.ttl = options.ttl;
    this.cache = new Map();
  }
  
  /**
   * Retrieves a value from the cache.
   * Returns undefined if not found or if the entry has expired.
   * Moves the accessed item to the front (most recently used).
   */
  get(key: K): V | undefined {
    const node = this.cache.get(key);
    
    if (!node) {
      return undefined;
    }
    
    // Check TTL expiration
    if (this.ttl !== undefined && Date.now() - node.timestamp > this.ttl) {
      this.delete(key);
      return undefined;
    }
    
    // Move to front (most recently used)
    this.moveToFront(node);
    node.timestamp = Date.now();
    
    return node.value;
  }
  
  /**
   * Sets a value in the cache.
   * If the cache is full, evicts the least recently used item.
   */
  set(key: K, value: V): void {
    const existingNode = this.cache.get(key);
    
    if (existingNode) {
      // Update existing entry
      existingNode.value = value;
      existingNode.timestamp = Date.now();
      this.moveToFront(existingNode);
      return;
    }
    
    // Check if we need to evict
    if (this.cache.size >= this.maxSize) {
      this.evictLRU();
    }
    
    // Create new node
    const newNode: LRUNode<K, V> = {
      key,
      value,
      prev: null,
      next: this.head,
      timestamp: Date.now()
    };
    
    // Add to front of list
    if (this.head) {
      this.head.prev = newNode;
    }
    this.head = newNode;
    
    if (!this.tail) {
      this.tail = newNode;
    }
    
    this.cache.set(key, newNode);
  }
  
  /**
   * Checks if a key exists in the cache (without updating access time).
   */
  has(key: K): boolean {
    const node = this.cache.get(key);
    if (!node) return false;
    
    // Check TTL without deleting
    if (this.ttl !== undefined && Date.now() - node.timestamp > this.ttl) {
      return false;
    }
    
    return true;
  }
  
  /**
   * Deletes a key from the cache.
   */
  delete(key: K): boolean {
    const node = this.cache.get(key);
    if (!node) return false;
    
    this.removeNode(node);
    this.cache.delete(key);
    return true;
  }
  
  /**
   * Clears all entries from the cache.
   */
  clear(): void {
    this.cache.clear();
    this.head = null;
    this.tail = null;
  }
  
  /**
   * Returns the current size of the cache.
   */
  get size(): number {
    return this.cache.size;
  }
  
  /**
   * Returns all keys in order from most to least recently used.
   */
  keys(): K[] {
    const result: K[] = [];
    let current = this.head;
    while (current) {
      result.push(current.key);
      current = current.next;
    }
    return result;
  }
  
  /**
   * Removes a node from the doubly-linked list.
   */
  private removeNode(node: LRUNode<K, V>): void {
    if (node.prev) {
      node.prev.next = node.next;
    } else {
      this.head = node.next;
    }
    
    if (node.next) {
      node.next.prev = node.prev;
    } else {
      this.tail = node.prev;
    }
  }
  
  /**
   * Moves a node to the front of the list (most recently used).
   */
  private moveToFront(node: LRUNode<K, V>): void {
    if (node === this.head) return; // Already at front
    
    this.removeNode(node);
    
    node.prev = null;
    node.next = this.head;
    
    if (this.head) {
      this.head.prev = node;
    }
    this.head = node;
    
    if (!this.tail) {
      this.tail = node;
    }
  }
  
  /**
   * Evicts the least recently used item (at the tail).
   */
  private evictLRU(): void {
    if (!this.tail) return;
    
    this.cache.delete(this.tail.key);
    
    if (this.tail.prev) {
      this.tail.prev.next = null;
      this.tail = this.tail.prev;
    } else {
      this.head = null;
      this.tail = null;
    }
  }
}

/**
 * Simple throttle using timestamps - lightweight alternative.
 * Does not support trailing invocation.
 */
export function simpleThrottle<T extends (...args: unknown[]) => unknown>(
  fn: T,
  wait: number
): (...args: Parameters<T>) => void {
  let lastCall = 0;
  
  return function(this: unknown, ...args: Parameters<T>): void {
    const now = Date.now();
    if (now - lastCall >= wait) {
      lastCall = now;
      fn.apply(this, args);
    }
  };
}

/**
 * Simple debounce - lightweight alternative without leading edge support.
 */
export function simpleDebounce<T extends (...args: unknown[]) => unknown>(
  fn: T,
  wait: number
): (...args: Parameters<T>) => void {
  let timeoutId: ReturnType<typeof setTimeout> | null = null;
  
  return function(this: unknown, ...args: Parameters<T>): void {
    if (timeoutId) {
      clearTimeout(timeoutId);
    }
    
    timeoutId = setTimeout(() => {
      fn.apply(this, args);
    }, wait);
  };
}

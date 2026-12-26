// Async Batcher with Size and Timeout — (Uber) push, flush, clear, size/timeout flush, timer reset, retry

/**
 * Configuration options for the AsyncBatcher.
 */
interface BatcherOptions<T> {
  /** Maximum items before auto-flush */
  maxBatchSize: number;
  /** Maximum wait time before auto-flush (ms) */
  maxWaitTime: number;
  /** Function to process the batch */
  processBatch: (items: T[]) => Promise<void>;
  /** Number of retry attempts on failure (default: 0) */
  retries?: number;
  /** Delay between retries in ms (default: 1000) */
  retryDelay?: number;
  /** Callback when batch succeeds */
  onSuccess?: (items: T[]) => void;
  /** Callback when batch fails after all retries */
  onError?: (error: Error, items: T[]) => void;
}

/**
 * AsyncBatcher collects items and flushes them in batches.
 * 
 * Flushes occur when:
 * 1. Batch size reaches maxBatchSize
 * 2. maxWaitTime elapses since first item in batch
 * 3. flush() is called manually
 * 
 * Features:
 * - Automatic batching by size or time
 * - Timer resets when batch flushes
 * - Retry support for failed flushes
 * - Callbacks for success/error handling
 */
export class AsyncBatcher<T> {
  private batch: T[] = [];
  private timer: ReturnType<typeof setTimeout> | null = null;
  private maxBatchSize: number;
  private maxWaitTime: number;
  private processBatch: (items: T[]) => Promise<void>;
  private retries: number;
  private retryDelay: number;
  private onSuccess?: (items: T[]) => void;
  private onError?: (error: Error, items: T[]) => void;
  private isFlushing: boolean = false;
  private flushPromise: Promise<void> | null = null;
  
  constructor(options: BatcherOptions<T>) {
    this.maxBatchSize = options.maxBatchSize;
    this.maxWaitTime = options.maxWaitTime;
    this.processBatch = options.processBatch;
    this.retries = options.retries ?? 0;
    this.retryDelay = options.retryDelay ?? 1000;
    this.onSuccess = options.onSuccess;
    this.onError = options.onError;
  }
  
  /**
   * Adds an item to the current batch.
   * May trigger an automatic flush if batch size is reached.
   */
  push(item: T): void {
    this.batch.push(item);
    
    // Start timer on first item
    if (this.batch.length === 1) {
      this.startTimer();
    }
    
    // Check if we've reached max batch size
    if (this.batch.length >= this.maxBatchSize) {
      this.flush();
    }
  }
  
  /**
   * Adds multiple items to the batch.
   */
  pushMany(items: T[]): void {
    for (const item of items) {
      this.push(item);
    }
  }
  
  /**
   * Manually triggers a flush of the current batch.
   * Returns a promise that resolves when the flush completes.
   */
  async flush(): Promise<void> {
    // If already flushing, wait for it and return
    if (this.isFlushing && this.flushPromise) {
      return this.flushPromise;
    }
    
    // Clear the timer since we're flushing now
    this.clearTimer();
    
    // If batch is empty, nothing to do
    if (this.batch.length === 0) {
      return;
    }
    
    // Take the current batch and clear it
    const itemsToFlush = this.batch;
    this.batch = [];
    
    // Mark as flushing
    this.isFlushing = true;
    this.flushPromise = this.executeFlush(itemsToFlush);
    
    try {
      await this.flushPromise;
    } finally {
      this.isFlushing = false;
      this.flushPromise = null;
    }
  }
  
  /**
   * Executes the flush with retry logic.
   */
  private async executeFlush(items: T[]): Promise<void> {
    let lastError: Error | undefined;
    
    for (let attempt = 0; attempt <= this.retries; attempt++) {
      try {
        await this.processBatch(items);
        this.onSuccess?.(items);
        return;
      } catch (error) {
        lastError = error instanceof Error ? error : new Error(String(error));
        
        // If we have more retries, wait before trying again
        if (attempt < this.retries) {
          await this.delay(this.retryDelay * Math.pow(2, attempt)); // Exponential backoff
        }
      }
    }
    
    // All retries exhausted
    this.onError?.(lastError!, items);
  }
  
  /**
   * Clears the current batch without flushing.
   * Use with caution - items will be lost.
   */
  clear(): void {
    this.batch = [];
    this.clearTimer();
  }
  
  /**
   * Returns the number of items in the current batch.
   */
  get size(): number {
    return this.batch.length;
  }
  
  /**
   * Returns whether a flush is currently in progress.
   */
  get flushing(): boolean {
    return this.isFlushing;
  }
  
  /**
   * Starts the auto-flush timer.
   */
  private startTimer(): void {
    if (this.timer !== null) {
      return;
    }
    
    this.timer = setTimeout(() => {
      this.timer = null;
      this.flush();
    }, this.maxWaitTime);
  }
  
  /**
   * Clears the auto-flush timer.
   */
  private clearTimer(): void {
    if (this.timer !== null) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  }
  
  /**
   * Helper delay function.
   */
  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
  
  /**
   * Flushes any remaining items and cleans up.
   * Call this before destroying the batcher.
   */
  async dispose(): Promise<void> {
    await this.flush();
    this.clearTimer();
  }
}

/**
 * Debounced batcher that resets the timer on each push.
 * Only flushes after no items have been pushed for maxWaitTime.
 * Useful when you want to wait for a "quiet period".
 */
export class DebouncedBatcher<T> {
  private batch: T[] = [];
  private timer: ReturnType<typeof setTimeout> | null = null;
  private maxWaitTime: number;
  private processBatch: (items: T[]) => Promise<void>;
  
  constructor(
    maxWaitTime: number,
    processBatch: (items: T[]) => Promise<void>
  ) {
    this.maxWaitTime = maxWaitTime;
    this.processBatch = processBatch;
  }
  
  /**
   * Adds an item and resets the debounce timer.
   */
  push(item: T): void {
    this.batch.push(item);
    
    // Reset timer on every push
    if (this.timer !== null) {
      clearTimeout(this.timer);
    }
    
    this.timer = setTimeout(() => {
      this.timer = null;
      this.flush();
    }, this.maxWaitTime);
  }
  
  /**
   * Manually flushes the batch.
   */
  async flush(): Promise<void> {
    if (this.timer !== null) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    
    if (this.batch.length === 0) {
      return;
    }
    
    const items = this.batch;
    this.batch = [];
    await this.processBatch(items);
  }
  
  get size(): number {
    return this.batch.length;
  }
}

/**
 * Keyed batcher that maintains separate batches per key.
 * Useful for batching updates to different resources.
 */
export class KeyedBatcher<K, V> {
  private batchers: Map<K, AsyncBatcher<V>> = new Map();
  private options: Omit<BatcherOptions<V>, 'processBatch'>;
  private processBatch: (key: K, items: V[]) => Promise<void>;
  
  constructor(
    options: Omit<BatcherOptions<V>, 'processBatch'>,
    processBatch: (key: K, items: V[]) => Promise<void>
  ) {
    this.options = options;
    this.processBatch = processBatch;
  }
  
  /**
   * Pushes an item to the batch for a specific key.
   */
  push(key: K, item: V): void {
    if (!this.batchers.has(key)) {
      this.batchers.set(key, new AsyncBatcher({
        ...this.options,
        processBatch: (items) => this.processBatch(key, items)
      }));
    }
    
    this.batchers.get(key)!.push(item);
  }
  
  /**
   * Flushes all batchers.
   */
  async flushAll(): Promise<void> {
    const flushPromises = Array.from(this.batchers.values()).map(b => b.flush());
    await Promise.all(flushPromises);
  }
  
  /**
   * Flushes a specific key's batch.
   */
  async flush(key: K): Promise<void> {
    await this.batchers.get(key)?.flush();
  }
  
  /**
   * Clears all batchers.
   */
  clear(): void {
    for (const batcher of this.batchers.values()) {
      batcher.clear();
    }
  }
  
  /**
   * Disposes all batchers.
   */
  async dispose(): Promise<void> {
    await this.flushAll();
    this.batchers.clear();
  }
}

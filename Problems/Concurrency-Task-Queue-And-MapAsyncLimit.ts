// Concurrency Task Queue and mapAsyncLimit — (Uber) Concurrency K, Task IDs, Callbacks, Custom Executors, Caching

/**
 * Represents a task to be executed by the queue.
 */
interface Task<T> {
  id: string;
  execute: () => Promise<T>;
  priority?: number;
  retries?: number;
  timeout?: number;
}

/**
 * Result of a task execution.
 */
interface TaskResult<T> {
  id: string;
  success: boolean;
  value?: T;
  error?: Error;
  duration: number;
}

/**
 * Options for the TaskQueue.
 */
interface TaskQueueOptions {
  concurrency: number;
  defaultRetries?: number;
  defaultTimeout?: number;
  onTaskStart?: (id: string) => void;
  onTaskComplete?: (result: TaskResult<unknown>) => void;
  onTaskError?: (id: string, error: Error) => void;
}

/**
 * A task queue that limits concurrent executions.
 * 
 * Features:
 * - Configurable concurrency limit (K parallel tasks)
 * - Task IDs for tracking
 * - Success/error callbacks
 * - Retry support with configurable attempts
 * - Timeout support
 * - Priority ordering
 */
export class TaskQueue<T = unknown> {
  private concurrency: number;
  private running: number = 0;
  private queue: Task<T>[] = [];
  private results: Map<string, TaskResult<T>> = new Map();
  private defaultRetries: number;
  private defaultTimeout: number;
  private onTaskStart?: (id: string) => void;
  private onTaskComplete?: (result: TaskResult<T>) => void;
  private onTaskError?: (id: string, error: Error) => void;
  
  constructor(options: TaskQueueOptions) {
    this.concurrency = options.concurrency;
    this.defaultRetries = options.defaultRetries ?? 0;
    this.defaultTimeout = options.defaultTimeout ?? 0;
    this.onTaskStart = options.onTaskStart;
    this.onTaskComplete = options.onTaskComplete as ((result: TaskResult<T>) => void) | undefined;
    this.onTaskError = options.onTaskError;
  }
  
  /**
   * Adds a task to the queue.
   * Returns a promise that resolves when the task completes.
   */
  add(task: Task<T>): Promise<TaskResult<T>> {
    return new Promise((resolve) => {
      const wrappedTask: Task<T> = {
        ...task,
        execute: async () => {
          const result = await this.executeWithRetry(task);
          resolve(result);
          return result.value!;
        }
      };
      
      this.queue.push(wrappedTask);
      // Sort by priority (higher first)
      this.queue.sort((a, b) => (b.priority ?? 0) - (a.priority ?? 0));
      this.processQueue();
    });
  }
  
  /**
   * Adds multiple tasks and returns when all complete.
   */
  async addAll(tasks: Task<T>[]): Promise<TaskResult<T>[]> {
    const promises = tasks.map(task => this.add(task));
    return Promise.all(promises);
  }
  
  /**
   * Processes the queue, respecting concurrency limit.
   */
  private async processQueue(): Promise<void> {
    while (this.running < this.concurrency && this.queue.length > 0) {
      const task = this.queue.shift()!;
      this.running++;
      
      this.onTaskStart?.(task.id);
      
      try {
        await task.execute();
      } finally {
        this.running--;
        this.processQueue();
      }
    }
  }
  
  /**
   * Executes a task with retry logic.
   */
  private async executeWithRetry(task: Task<T>): Promise<TaskResult<T>> {
    const maxRetries = task.retries ?? this.defaultRetries;
    const timeout = task.timeout ?? this.defaultTimeout;
    const startTime = Date.now();
    
    let lastError: Error | undefined;
    
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        const value = await this.executeWithTimeout(task.execute, timeout);
        
        const result: TaskResult<T> = {
          id: task.id,
          success: true,
          value,
          duration: Date.now() - startTime
        };
        
        this.results.set(task.id, result);
        this.onTaskComplete?.(result);
        return result;
      } catch (error) {
        lastError = error instanceof Error ? error : new Error(String(error));
        
        if (attempt < maxRetries) {
          // Wait before retry with exponential backoff
          await this.delay(Math.pow(2, attempt) * 100);
        }
      }
    }
    
    const result: TaskResult<T> = {
      id: task.id,
      success: false,
      error: lastError,
      duration: Date.now() - startTime
    };
    
    this.results.set(task.id, result);
    this.onTaskError?.(task.id, lastError!);
    this.onTaskComplete?.(result);
    return result;
  }
  
  /**
   * Executes a function with a timeout.
   */
  private async executeWithTimeout<R>(fn: () => Promise<R>, timeout: number): Promise<R> {
    if (timeout <= 0) {
      return fn();
    }
    
    return Promise.race([
      fn(),
      new Promise<never>((_, reject) => 
        setTimeout(() => reject(new Error('Task timeout')), timeout)
      )
    ]);
  }
  
  /**
   * Helper delay function.
   */
  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
  
  /**
   * Gets the result of a completed task.
   */
  getResult(id: string): TaskResult<T> | undefined {
    return this.results.get(id);
  }
  
  /**
   * Returns the number of currently running tasks.
   */
  get activeCount(): number {
    return this.running;
  }
  
  /**
   * Returns the number of pending tasks.
   */
  get pendingCount(): number {
    return this.queue.length;
  }
  
  /**
   * Clears all pending tasks.
   */
  clear(): void {
    this.queue = [];
  }
}

/**
 * Maps over an array with limited concurrency.
 * Like Promise.all but with at most K promises running at once.
 * 
 * @param items - Array of items to process
 * @param mapper - Async function to apply to each item
 * @param concurrency - Maximum concurrent operations (default: 5)
 * @returns Array of results in original order
 */
export async function mapAsyncLimit<T, R>(
  items: T[],
  mapper: (item: T, index: number) => Promise<R>,
  concurrency: number = 5
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let currentIndex = 0;
  
  async function worker(): Promise<void> {
    while (currentIndex < items.length) {
      const index = currentIndex++;
      results[index] = await mapper(items[index], index);
    }
  }
  
  // Start K workers
  const workers = Array.from(
    { length: Math.min(concurrency, items.length) },
    () => worker()
  );
  
  await Promise.all(workers);
  return results;
}

/**
 * Maps with concurrency and collects errors instead of failing fast.
 */
export async function mapAsyncLimitSettled<T, R>(
  items: T[],
  mapper: (item: T, index: number) => Promise<R>,
  concurrency: number = 5
): Promise<PromiseSettledResult<R>[]> {
  const results: PromiseSettledResult<R>[] = new Array(items.length);
  let currentIndex = 0;
  
  async function worker(): Promise<void> {
    while (currentIndex < items.length) {
      const index = currentIndex++;
      try {
        const value = await mapper(items[index], index);
        results[index] = { status: 'fulfilled', value };
      } catch (error) {
        results[index] = { status: 'rejected', reason: error };
      }
    }
  }
  
  const workers = Array.from(
    { length: Math.min(concurrency, items.length) },
    () => worker()
  );
  
  await Promise.all(workers);
  return results;
}

/**
 * Task executor with built-in caching.
 * Caches results to avoid re-executing identical tasks.
 */
export class CachingTaskExecutor<K, V> {
  private cache: Map<string, V> = new Map();
  private inFlight: Map<string, Promise<V>> = new Map();
  private keySerializer: (key: K) => string;
  
  constructor(keySerializer: (key: K) => string = JSON.stringify) {
    this.keySerializer = keySerializer;
  }
  
  /**
   * Executes a task, returning cached result if available.
   * Deduplicates concurrent requests for the same key.
   */
  async execute(key: K, task: () => Promise<V>): Promise<V> {
    const cacheKey = this.keySerializer(key);
    
    // Check cache first
    if (this.cache.has(cacheKey)) {
      return this.cache.get(cacheKey)!;
    }
    
    // Check if already in flight
    if (this.inFlight.has(cacheKey)) {
      return this.inFlight.get(cacheKey)!;
    }
    
    // Execute and cache
    const promise = task().then(result => {
      this.cache.set(cacheKey, result);
      this.inFlight.delete(cacheKey);
      return result;
    }).catch(error => {
      this.inFlight.delete(cacheKey);
      throw error;
    });
    
    this.inFlight.set(cacheKey, promise);
    return promise;
  }
  
  /**
   * Invalidates a cache entry.
   */
  invalidate(key: K): void {
    const cacheKey = this.keySerializer(key);
    this.cache.delete(cacheKey);
  }
  
  /**
   * Clears all cached results.
   */
  clear(): void {
    this.cache.clear();
  }
  
  /**
   * Returns the number of cached entries.
   */
  get size(): number {
    return this.cache.size;
  }
}

/**
 * Rate-limited task executor.
 * Ensures at most N requests per time window.
 */
export class RateLimitedExecutor {
  private tokens: number;
  private maxTokens: number;
  private refillRate: number; // tokens per ms
  private lastRefill: number;
  private queue: Array<{ task: () => Promise<unknown>; resolve: (value: unknown) => void; reject: (error: unknown) => void }> = [];
  
  constructor(maxRequests: number, windowMs: number) {
    this.maxTokens = maxRequests;
    this.tokens = maxRequests;
    this.refillRate = maxRequests / windowMs;
    this.lastRefill = Date.now();
  }
  
  /**
   * Executes a task when a token is available.
   */
  async execute<T>(task: () => Promise<T>): Promise<T> {
    return new Promise((resolve, reject) => {
      this.queue.push({ 
        task: task as () => Promise<unknown>, 
        resolve: resolve as (value: unknown) => void, 
        reject 
      });
      this.processQueue();
    });
  }
  
  private refillTokens(): void {
    const now = Date.now();
    const elapsed = now - this.lastRefill;
    this.tokens = Math.min(this.maxTokens, this.tokens + elapsed * this.refillRate);
    this.lastRefill = now;
  }
  
  private async processQueue(): Promise<void> {
    this.refillTokens();
    
    while (this.queue.length > 0 && this.tokens >= 1) {
      this.tokens--;
      const { task, resolve, reject } = this.queue.shift()!;
      
      try {
        const result = await task();
        resolve(result);
      } catch (error) {
        reject(error);
      }
    }
    
    // Schedule next check if queue not empty
    if (this.queue.length > 0) {
      const waitTime = (1 - this.tokens) / this.refillRate;
      setTimeout(() => this.processQueue(), Math.max(1, waitTime));
    }
  }
}

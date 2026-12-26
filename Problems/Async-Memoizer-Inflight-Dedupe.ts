// Async Memoizer with In-Flight Deduplication — (Uber/Rippling) Deep equality, Coalescing, TTL/LRU, No rejection caching

/**
 * Configuration options for the async memoizer.
 */
interface MemoizerOptions {
  /** Time-to-live for cached entries in milliseconds */
  ttl?: number;
  /** Maximum number of cached entries (LRU eviction) */
  maxSize?: number;
  /** Custom key serializer for arguments */
  keySerializer?: (args: unknown[]) => string;
  /** Whether to use deep equality for argument comparison (default: false) */
  deepEqual?: boolean;
}

/**
 * Cached entry with metadata.
 */
interface CacheEntry<T> {
  value: T;
  timestamp: number;
  accessTime: number;
}

/**
 * Creates a deep equality key serializer using JSON.stringify.
 * Handles object argument comparison by serializing to strings.
 */
function defaultKeySerializer(args: unknown[]): string {
  return JSON.stringify(args, (_, value) => {
    // Sort object keys for consistent serialization
    if (value && typeof value === 'object' && !Array.isArray(value)) {
      return Object.keys(value).sort().reduce((sorted, key) => {
        sorted[key] = (value as Record<string, unknown>)[key];
        return sorted;
      }, {} as Record<string, unknown>);
    }
    return value;
  });
}

/**
 * Creates an async memoizer with in-flight request deduplication.
 * 
 * Features:
 * - Caches successful results
 * - Coalesces concurrent in-flight calls with same arguments
 * - Does NOT cache rejections (failed calls can be retried)
 * - Optional TTL for cache expiration
 * - Optional LRU eviction when max size is reached
 * - Deep equality argument comparison option
 * 
 * @param fn - The async function to memoize
 * @param options - Configuration options
 * @returns Memoized version of the function
 */
export function asyncMemoize<TArgs extends unknown[], TResult>(
  fn: (...args: TArgs) => Promise<TResult>,
  options: MemoizerOptions = {}
): (...args: TArgs) => Promise<TResult> {
  const {
    ttl,
    maxSize,
    keySerializer = defaultKeySerializer,
    deepEqual = false
  } = options;

  // Cache for resolved values
  const cache = new Map<string, CacheEntry<TResult>>();
  
  // Map of in-flight promises to deduplicate concurrent requests
  const inFlight = new Map<string, Promise<TResult>>();

  /**
   * Checks if a cache entry is still valid (not expired).
   */
  function isEntryValid(entry: CacheEntry<TResult>): boolean {
    if (!ttl) return true;
    return Date.now() - entry.timestamp < ttl;
  }

  /**
   * Evicts least recently used entries if cache exceeds max size.
   */
  function evictIfNeeded(): void {
    if (!maxSize || cache.size <= maxSize) return;

    // Find and remove least recently accessed entry
    let oldestKey: string | null = null;
    let oldestTime = Infinity;

    for (const [key, entry] of cache) {
      if (entry.accessTime < oldestTime) {
        oldestTime = entry.accessTime;
        oldestKey = key;
      }
    }

    if (oldestKey) {
      cache.delete(oldestKey);
    }
  }

  return async function memoized(...args: TArgs): Promise<TResult> {
    const key = keySerializer(args);

    // Check cache first
    const cached = cache.get(key);
    if (cached && isEntryValid(cached)) {
      // Update access time for LRU tracking
      cached.accessTime = Date.now();
      return cached.value;
    }

    // Remove expired entry if present
    if (cached) {
      cache.delete(key);
    }

    // Check if there's already an in-flight request for this key
    const existing = inFlight.get(key);
    if (existing) {
      // Coalesce with existing request
      return existing;
    }

    // Create new request
    const promise = fn(...args)
      .then((result) => {
        // Cache successful result
        cache.set(key, {
          value: result,
          timestamp: Date.now(),
          accessTime: Date.now()
        });
        
        // Evict old entries if needed
        evictIfNeeded();
        
        return result;
      })
      .finally(() => {
        // Remove from in-flight map regardless of success/failure
        inFlight.delete(key);
      });

    // Track this request as in-flight
    inFlight.set(key, promise);

    return promise;
  };
}

/**
 * Extends the memoizer with manual cache control.
 */
export function asyncMemoizeWithControl<TArgs extends unknown[], TResult>(
  fn: (...args: TArgs) => Promise<TResult>,
  options: MemoizerOptions = {}
): {
  (...args: TArgs): Promise<TResult>;
  invalidate: (...args: TArgs) => void;
  invalidateAll: () => void;
  has: (...args: TArgs) => boolean;
  getSize: () => number;
} {
  const keySerializer = options.keySerializer ?? defaultKeySerializer;
  const cache = new Map<string, CacheEntry<TResult>>();
  const inFlight = new Map<string, Promise<TResult>>();
  const { ttl, maxSize } = options;

  function isEntryValid(entry: CacheEntry<TResult>): boolean {
    if (!ttl) return true;
    return Date.now() - entry.timestamp < ttl;
  }

  function evictIfNeeded(): void {
    if (!maxSize || cache.size <= maxSize) return;
    let oldestKey: string | null = null;
    let oldestTime = Infinity;
    for (const [key, entry] of cache) {
      if (entry.accessTime < oldestTime) {
        oldestTime = entry.accessTime;
        oldestKey = key;
      }
    }
    if (oldestKey) cache.delete(oldestKey);
  }

  const memoized = async function(...args: TArgs): Promise<TResult> {
    const key = keySerializer(args);

    const cached = cache.get(key);
    if (cached && isEntryValid(cached)) {
      cached.accessTime = Date.now();
      return cached.value;
    }

    if (cached) cache.delete(key);

    const existing = inFlight.get(key);
    if (existing) return existing;

    const promise = fn(...args)
      .then((result) => {
        cache.set(key, {
          value: result,
          timestamp: Date.now(),
          accessTime: Date.now()
        });
        evictIfNeeded();
        return result;
      })
      .finally(() => {
        inFlight.delete(key);
      });

    inFlight.set(key, promise);
    return promise;
  };

  // Add control methods
  memoized.invalidate = (...args: TArgs): void => {
    const key = keySerializer(args);
    cache.delete(key);
  };

  memoized.invalidateAll = (): void => {
    cache.clear();
  };

  memoized.has = (...args: TArgs): boolean => {
    const key = keySerializer(args);
    const entry = cache.get(key);
    return !!entry && isEntryValid(entry);
  };

  memoized.getSize = (): number => cache.size;

  return memoized;
}

/**
 * Decorator-style memoizer for class methods.
 * Usage: @memoizeMethod({ ttl: 5000 })
 */
export function memoizeMethod(options: MemoizerOptions = {}) {
  return function <T extends (...args: unknown[]) => Promise<unknown>>(
    _target: object,
    _propertyKey: string,
    descriptor: TypedPropertyDescriptor<T>
  ): TypedPropertyDescriptor<T> {
    const originalMethod = descriptor.value!;
    
    // Create a WeakMap to store memoized versions per instance
    const memoizedMethods = new WeakMap<object, T>();

    descriptor.value = function(this: object, ...args: unknown[]): Promise<unknown> {
      if (!memoizedMethods.has(this)) {
        const bound = originalMethod.bind(this) as T;
        const memoized = asyncMemoize(bound, options) as T;
        memoizedMethods.set(this, memoized);
      }
      return memoizedMethods.get(this)!(...args);
    } as T;

    return descriptor;
  };
}

/**
 * Creates a request deduplicator without caching.
 * Only deduplicates concurrent in-flight requests.
 */
export function dedupe<TArgs extends unknown[], TResult>(
  fn: (...args: TArgs) => Promise<TResult>,
  keySerializer: (args: TArgs) => string = (args) => JSON.stringify(args)
): (...args: TArgs) => Promise<TResult> {
  const inFlight = new Map<string, Promise<TResult>>();

  return async function(...args: TArgs): Promise<TResult> {
    const key = keySerializer(args);

    const existing = inFlight.get(key);
    if (existing) {
      return existing;
    }

    const promise = fn(...args).finally(() => {
      inFlight.delete(key);
    });

    inFlight.set(key, promise);
    return promise;
  };
}

/**
 * SWR-style memoizer that returns stale data while revalidating.
 * "Stale-While-Revalidate" pattern for better UX.
 */
export function staleWhileRevalidate<TArgs extends unknown[], TResult>(
  fn: (...args: TArgs) => Promise<TResult>,
  options: {
    staleTime: number;
    keySerializer?: (args: unknown[]) => string;
  }
): (...args: TArgs) => Promise<TResult> {
  const { staleTime, keySerializer = defaultKeySerializer } = options;
  const cache = new Map<string, { value: TResult; timestamp: number }>();
  const revalidating = new Set<string>();

  return async function(...args: TArgs): Promise<TResult> {
    const key = keySerializer(args);
    const cached = cache.get(key);
    const now = Date.now();

    // If we have cached data
    if (cached) {
      const isStale = now - cached.timestamp > staleTime;
      
      if (isStale && !revalidating.has(key)) {
        // Revalidate in background
        revalidating.add(key);
        fn(...args)
          .then((result) => {
            cache.set(key, { value: result, timestamp: Date.now() });
          })
          .finally(() => {
            revalidating.delete(key);
          });
      }
      
      // Return cached data immediately
      return cached.value;
    }

    // No cache - must fetch
    const result = await fn(...args);
    cache.set(key, { value: result, timestamp: now });
    return result;
  };
}

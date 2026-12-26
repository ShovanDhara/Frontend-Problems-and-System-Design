// Fetch with Timeout, Retry, and Cancellation — (Airbnb/Intuit/Angel One) AbortController, Exponential Backoff, Rate Limiting

/**
 * Options for fetch with timeout and retry.
 */
interface FetchOptions extends RequestInit {
  /** Timeout in milliseconds */
  timeout?: number;
  /** Number of retry attempts */
  retries?: number;
  /** Initial retry delay in milliseconds */
  retryDelay?: number;
  /** Maximum retry delay in milliseconds */
  maxRetryDelay?: number;
  /** Multiplier for exponential backoff (default: 2) */
  backoffMultiplier?: number;
  /** HTTP status codes that should trigger a retry */
  retryStatusCodes?: number[];
  /** Callback when a retry occurs */
  onRetry?: (attempt: number, error: Error) => void;
}

/**
 * Fetches a resource with timeout support using AbortController.
 * 
 * @param url - The URL to fetch
 * @param options - Fetch options including timeout
 * @returns Promise resolving to the Response
 */
export async function fetchWithTimeout(
  url: string,
  options: FetchOptions = {}
): Promise<Response> {
  const { timeout = 30000, signal: externalSignal, ...fetchOptions } = options;

  // Create an AbortController for timeout
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeout);

  // Handle external abort signal if provided
  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort();
    } else {
      externalSignal.addEventListener('abort', () => controller.abort());
    }
  }

  try {
    const response = await fetch(url, {
      ...fetchOptions,
      signal: controller.signal
    });
    return response;
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') {
      // Determine if it was timeout or external cancellation
      if (externalSignal?.aborted) {
        throw new Error('Request cancelled');
      }
      throw new Error(`Request timeout after ${timeout}ms`);
    }
    throw error;
  } finally {
    clearTimeout(timeoutId);
  }
}

/**
 * Fetches a resource with automatic retry on failure.
 * Uses exponential backoff for retry delays.
 * 
 * @param url - The URL to fetch
 * @param options - Fetch options including retry configuration
 * @returns Promise resolving to the Response
 */
export async function fetchWithRetry(
  url: string,
  options: FetchOptions = {}
): Promise<Response> {
  const {
    retries = 3,
    retryDelay = 1000,
    maxRetryDelay = 30000,
    backoffMultiplier = 2,
    retryStatusCodes = [408, 429, 500, 502, 503, 504],
    onRetry,
    ...fetchOptions
  } = options;

  let lastError: Error | undefined;
  let currentDelay = retryDelay;

  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const response = await fetchWithTimeout(url, fetchOptions);

      // Check if status code should trigger retry
      if (!response.ok && retryStatusCodes.includes(response.status) && attempt < retries) {
        const error = new Error(`HTTP ${response.status}: ${response.statusText}`);
        onRetry?.(attempt + 1, error);
        await delay(currentDelay);
        currentDelay = Math.min(currentDelay * backoffMultiplier, maxRetryDelay);
        continue;
      }

      return response;
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));

      // Don't retry if request was cancelled
      if (lastError.message.includes('cancelled')) {
        throw lastError;
      }

      // If we have retries left, wait and try again
      if (attempt < retries) {
        onRetry?.(attempt + 1, lastError);
        await delay(currentDelay);
        currentDelay = Math.min(currentDelay * backoffMultiplier, maxRetryDelay);
      }
    }
  }

  throw lastError ?? new Error('Request failed');
}

/**
 * Helper delay function.
 */
function delay(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Creates a cancellable fetch request.
 * Returns both the promise and an abort function.
 */
export function cancellableFetch(
  url: string,
  options: RequestInit = {}
): { promise: Promise<Response>; cancel: () => void } {
  const controller = new AbortController();

  const promise = fetch(url, {
    ...options,
    signal: controller.signal
  });

  return {
    promise,
    cancel: () => controller.abort()
  };
}

/**
 * Creates a request manager that cancels stale requests.
 * When a new request is made, any pending previous request is cancelled.
 * Useful for search-as-you-type or autocomplete features.
 */
export class StaleRequestCanceller {
  private currentController: AbortController | null = null;
  private requestId: number = 0;

  /**
   * Makes a fetch request, cancelling any previous pending request.
   */
  async fetch(url: string, options: RequestInit = {}): Promise<Response | null> {
    // Cancel previous request if any
    this.currentController?.abort();

    // Create new controller for this request
    const controller = new AbortController();
    this.currentController = controller;
    const myRequestId = ++this.requestId;

    try {
      const response = await fetch(url, {
        ...options,
        signal: controller.signal
      });

      // Check if this request is still the latest
      if (myRequestId !== this.requestId) {
        return null; // A newer request was made
      }

      return response;
    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') {
        return null; // Request was cancelled
      }
      throw error;
    }
  }

  /**
   * Cancels the current pending request.
   */
  cancel(): void {
    this.currentController?.abort();
    this.currentController = null;
  }
}

/**
 * Rolling window rate limiter for client-side request throttling.
 * Limits requests to a maximum count within a time window.
 */
export class RollingWindowRateLimiter {
  private timestamps: number[] = [];
  private maxRequests: number;
  private windowMs: number;

  constructor(maxRequests: number, windowMs: number) {
    this.maxRequests = maxRequests;
    this.windowMs = windowMs;
  }

  /**
   * Checks if a request can be made right now.
   */
  canRequest(): boolean {
    this.pruneOldTimestamps();
    return this.timestamps.length < this.maxRequests;
  }

  /**
   * Records a request timestamp.
   */
  recordRequest(): void {
    this.timestamps.push(Date.now());
  }

  /**
   * Returns the time to wait before the next request is allowed.
   */
  getWaitTime(): number {
    this.pruneOldTimestamps();
    
    if (this.timestamps.length < this.maxRequests) {
      return 0;
    }

    // Calculate when the oldest request will expire
    const oldestTimestamp = this.timestamps[0];
    const expiresAt = oldestTimestamp + this.windowMs;
    return Math.max(0, expiresAt - Date.now());
  }

  /**
   * Removes timestamps outside the current window.
   */
  private pruneOldTimestamps(): void {
    const cutoff = Date.now() - this.windowMs;
    this.timestamps = this.timestamps.filter(ts => ts > cutoff);
  }

  /**
   * Returns the number of remaining requests in the current window.
   */
  get remaining(): number {
    this.pruneOldTimestamps();
    return Math.max(0, this.maxRequests - this.timestamps.length);
  }
}

/**
 * Rate-limited fetch that queues requests when limit is exceeded.
 */
export class RateLimitedFetch {
  private rateLimiter: RollingWindowRateLimiter;
  private queue: Array<{
    url: string;
    options: RequestInit;
    resolve: (value: Response) => void;
    reject: (reason: unknown) => void;
  }> = [];
  private processing: boolean = false;

  constructor(maxRequests: number, windowMs: number) {
    this.rateLimiter = new RollingWindowRateLimiter(maxRequests, windowMs);
  }

  /**
   * Fetches a URL with rate limiting.
   * Queues the request if rate limit is exceeded.
   */
  async fetch(url: string, options: RequestInit = {}): Promise<Response> {
    return new Promise((resolve, reject) => {
      this.queue.push({ url, options, resolve, reject });
      this.processQueue();
    });
  }

  /**
   * Processes the queue respecting rate limits.
   */
  private async processQueue(): Promise<void> {
    if (this.processing) return;
    this.processing = true;

    while (this.queue.length > 0) {
      const waitTime = this.rateLimiter.getWaitTime();
      
      if (waitTime > 0) {
        await delay(waitTime);
        continue;
      }

      const request = this.queue.shift()!;
      this.rateLimiter.recordRequest();

      try {
        const response = await fetch(request.url, request.options);
        request.resolve(response);
      } catch (error) {
        request.reject(error);
      }
    }

    this.processing = false;
  }
}

/**
 * Creates a fetch wrapper with all features combined.
 */
export function createFetchClient(config: {
  baseUrl?: string;
  defaultTimeout?: number;
  defaultRetries?: number;
  rateLimit?: { maxRequests: number; windowMs: number };
}) {
  const rateLimiter = config.rateLimit
    ? new RollingWindowRateLimiter(config.rateLimit.maxRequests, config.rateLimit.windowMs)
    : null;

  return async function(
    path: string,
    options: FetchOptions = {}
  ): Promise<Response> {
    const url = config.baseUrl ? `${config.baseUrl}${path}` : path;
    
    // Wait for rate limit if configured
    if (rateLimiter) {
      const waitTime = rateLimiter.getWaitTime();
      if (waitTime > 0) {
        await delay(waitTime);
      }
      rateLimiter.recordRequest();
    }

    return fetchWithRetry(url, {
      timeout: config.defaultTimeout ?? 30000,
      retries: config.defaultRetries ?? 3,
      ...options
    });
  };
}

// Circuit Breaker Wrapper — (Atlassian) Failure threshold, open cooldown, half-open trial, async support, fallback

/**
 * Circuit breaker states.
 */
type CircuitState = 'CLOSED' | 'OPEN' | 'HALF_OPEN';

/**
 * Configuration options for the circuit breaker.
 */
interface CircuitBreakerOptions {
  /** Number of failures before opening the circuit (default: 5) */
  failureThreshold?: number;
  /** Time in ms before attempting to close an open circuit (default: 30000) */
  resetTimeout?: number;
  /** Number of successful calls needed to close a half-open circuit (default: 1) */
  successThreshold?: number;
  /** Optional fallback function when circuit is open */
  fallback?: () => unknown;
  /** Callback when circuit state changes */
  onStateChange?: (from: CircuitState, to: CircuitState) => void;
  /** Determine if an error should count as a failure (default: all errors count) */
  isFailure?: (error: Error) => boolean;
}

/**
 * Circuit breaker stats for monitoring.
 */
interface CircuitBreakerStats {
  state: CircuitState;
  failures: number;
  successes: number;
  consecutiveSuccesses: number;
  lastFailureTime: number | null;
  totalRequests: number;
  failedRequests: number;
}

/**
 * Circuit Breaker implementation following the standard pattern.
 * 
 * States:
 * - CLOSED: Normal operation, requests pass through
 * - OPEN: Too many failures, requests are blocked
 * - HALF_OPEN: Testing if service has recovered
 * 
 * Transitions:
 * - CLOSED -> OPEN: When failure count exceeds threshold
 * - OPEN -> HALF_OPEN: After reset timeout expires
 * - HALF_OPEN -> CLOSED: When a trial request succeeds
 * - HALF_OPEN -> OPEN: When a trial request fails
 */
export class CircuitBreaker {
  private state: CircuitState = 'CLOSED';
  private failures: number = 0;
  private successes: number = 0;
  private consecutiveSuccesses: number = 0;
  private lastFailureTime: number | null = null;
  private totalRequests: number = 0;
  private failedRequests: number = 0;
  
  private readonly failureThreshold: number;
  private readonly resetTimeout: number;
  private readonly successThreshold: number;
  private readonly fallback?: () => unknown;
  private readonly onStateChange?: (from: CircuitState, to: CircuitState) => void;
  private readonly isFailure: (error: Error) => boolean;

  constructor(options: CircuitBreakerOptions = {}) {
    this.failureThreshold = options.failureThreshold ?? 5;
    this.resetTimeout = options.resetTimeout ?? 30000;
    this.successThreshold = options.successThreshold ?? 1;
    this.fallback = options.fallback;
    this.onStateChange = options.onStateChange;
    this.isFailure = options.isFailure ?? (() => true);
  }

  /**
   * Executes a function through the circuit breaker.
   * 
   * @param fn - The async function to execute
   * @returns The result of the function or fallback
   * @throws Error if circuit is open and no fallback provided
   */
  async execute<T>(fn: () => Promise<T>): Promise<T> {
    this.totalRequests++;

    // Check if circuit should transition from OPEN to HALF_OPEN
    if (this.state === 'OPEN' && this.shouldAttemptReset()) {
      this.transitionTo('HALF_OPEN');
    }

    // If circuit is OPEN, use fallback or throw
    if (this.state === 'OPEN') {
      if (this.fallback) {
        return this.fallback() as T;
      }
      throw new Error('Circuit breaker is OPEN');
    }

    try {
      const result = await fn();
      this.onSuccess();
      return result;
    } catch (error) {
      const err = error instanceof Error ? error : new Error(String(error));
      
      if (this.isFailure(err)) {
        this.onFailure();
      }
      
      throw error;
    }
  }

  /**
   * Wraps a function to automatically use the circuit breaker.
   */
  wrap<T extends unknown[], R>(
    fn: (...args: T) => Promise<R>
  ): (...args: T) => Promise<R> {
    return (...args: T) => this.execute(() => fn(...args));
  }

  /**
   * Handles a successful request.
   */
  private onSuccess(): void {
    this.successes++;
    this.consecutiveSuccesses++;

    if (this.state === 'HALF_OPEN') {
      if (this.consecutiveSuccesses >= this.successThreshold) {
        this.transitionTo('CLOSED');
        this.reset();
      }
    } else if (this.state === 'CLOSED') {
      // Reset failure count on success in closed state
      this.failures = 0;
    }
  }

  /**
   * Handles a failed request.
   */
  private onFailure(): void {
    this.failures++;
    this.failedRequests++;
    this.consecutiveSuccesses = 0;
    this.lastFailureTime = Date.now();

    if (this.state === 'HALF_OPEN') {
      // Any failure in half-open state reopens the circuit
      this.transitionTo('OPEN');
    } else if (this.state === 'CLOSED') {
      if (this.failures >= this.failureThreshold) {
        this.transitionTo('OPEN');
      }
    }
  }

  /**
   * Checks if enough time has passed to attempt reset.
   */
  private shouldAttemptReset(): boolean {
    if (!this.lastFailureTime) {
      return true;
    }
    return Date.now() - this.lastFailureTime >= this.resetTimeout;
  }

  /**
   * Transitions to a new state.
   */
  private transitionTo(newState: CircuitState): void {
    const oldState = this.state;
    this.state = newState;
    this.onStateChange?.(oldState, newState);
  }

  /**
   * Resets the circuit breaker to initial state.
   */
  private reset(): void {
    this.failures = 0;
    this.consecutiveSuccesses = 0;
  }

  /**
   * Manually resets the circuit breaker to closed state.
   */
  forceClose(): void {
    this.transitionTo('CLOSED');
    this.reset();
  }

  /**
   * Manually opens the circuit breaker.
   */
  forceOpen(): void {
    this.transitionTo('OPEN');
    this.lastFailureTime = Date.now();
  }

  /**
   * Returns the current state of the circuit breaker.
   */
  getState(): CircuitState {
    return this.state;
  }

  /**
   * Returns detailed statistics about the circuit breaker.
   */
  getStats(): CircuitBreakerStats {
    return {
      state: this.state,
      failures: this.failures,
      successes: this.successes,
      consecutiveSuccesses: this.consecutiveSuccesses,
      lastFailureTime: this.lastFailureTime,
      totalRequests: this.totalRequests,
      failedRequests: this.failedRequests
    };
  }

  /**
   * Checks if the circuit is allowing requests.
   */
  isAvailable(): boolean {
    if (this.state === 'CLOSED') {
      return true;
    }
    if (this.state === 'OPEN' && this.shouldAttemptReset()) {
      return true; // Will transition to HALF_OPEN
    }
    return this.state === 'HALF_OPEN';
  }
}

/**
 * Creates a circuit breaker wrapper for a specific async function.
 */
export function withCircuitBreaker<T extends unknown[], R>(
  fn: (...args: T) => Promise<R>,
  options?: CircuitBreakerOptions
): {
  call: (...args: T) => Promise<R>;
  breaker: CircuitBreaker;
} {
  const breaker = new CircuitBreaker(options);
  
  return {
    call: (...args: T) => breaker.execute(() => fn(...args)),
    breaker
  };
}

/**
 * Circuit breaker with sliding window for more accurate failure detection.
 */
export class SlidingWindowCircuitBreaker {
  private state: CircuitState = 'CLOSED';
  private window: Array<{ timestamp: number; success: boolean }> = [];
  private readonly windowSize: number;
  private readonly failureRateThreshold: number;
  private readonly minimumCalls: number;
  private readonly resetTimeout: number;
  private lastFailureTime: number | null = null;
  private readonly fallback?: () => unknown;

  constructor(options: {
    windowSize?: number;
    failureRateThreshold?: number;
    minimumCalls?: number;
    resetTimeout?: number;
    fallback?: () => unknown;
  } = {}) {
    this.windowSize = options.windowSize ?? 10000; // 10 seconds
    this.failureRateThreshold = options.failureRateThreshold ?? 0.5; // 50%
    this.minimumCalls = options.minimumCalls ?? 5;
    this.resetTimeout = options.resetTimeout ?? 30000;
    this.fallback = options.fallback;
  }

  async execute<T>(fn: () => Promise<T>): Promise<T> {
    this.pruneWindow();

    if (this.state === 'OPEN') {
      if (this.shouldAttemptReset()) {
        this.state = 'HALF_OPEN';
      } else if (this.fallback) {
        return this.fallback() as T;
      } else {
        throw new Error('Circuit breaker is OPEN');
      }
    }

    try {
      const result = await fn();
      this.recordResult(true);
      
      if (this.state === 'HALF_OPEN') {
        this.state = 'CLOSED';
      }
      
      return result;
    } catch (error) {
      this.recordResult(false);
      this.checkThreshold();
      throw error;
    }
  }

  private recordResult(success: boolean): void {
    this.window.push({ timestamp: Date.now(), success });
    if (!success) {
      this.lastFailureTime = Date.now();
    }
  }

  private pruneWindow(): void {
    const cutoff = Date.now() - this.windowSize;
    this.window = this.window.filter(r => r.timestamp > cutoff);
  }

  private checkThreshold(): void {
    if (this.window.length < this.minimumCalls) {
      return;
    }

    const failures = this.window.filter(r => !r.success).length;
    const failureRate = failures / this.window.length;

    if (failureRate >= this.failureRateThreshold) {
      this.state = 'OPEN';
    }
  }

  private shouldAttemptReset(): boolean {
    return !this.lastFailureTime || 
      Date.now() - this.lastFailureTime >= this.resetTimeout;
  }

  getState(): CircuitState {
    return this.state;
  }

  getFailureRate(): number {
    this.pruneWindow();
    if (this.window.length === 0) return 0;
    return this.window.filter(r => !r.success).length / this.window.length;
  }
}

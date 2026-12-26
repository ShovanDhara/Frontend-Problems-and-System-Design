// Analytics SDK Sequential Queue — (Flipkart) logEvent + sequential send, simulated delays/failures, retry with cap, batching

/**
 * Represents an analytics event to be tracked.
 */
interface AnalyticsEvent {
  id: string;
  name: string;
  properties: Record<string, unknown>;
  timestamp: number;
}

/**
 * Configuration for the Analytics SDK.
 */
interface AnalyticsConfig {
  /** Endpoint to send events to */
  endpoint?: string;
  /** Maximum retry attempts per event (default: 3) */
  maxRetries?: number;
  /** Batch size - send events in batches of this size (default: 1) */
  batchSize?: number;
  /** Flush interval in ms (default: 5000) */
  flushInterval?: number;
  /** Simulated send delay in ms (default: 1000) */
  sendDelay?: number;
  /** Failure rate for simulation (default: 0.2 = 20%) */
  failureRate?: number;
  /** Callback when event is sent successfully */
  onEventSent?: (event: AnalyticsEvent) => void;
  /** Callback when event fails after all retries */
  onEventFailed?: (event: AnalyticsEvent, error: Error) => void;
}

/**
 * Delay helper function.
 */
function delay(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Generates a unique ID for events.
 */
function generateId(): string {
  return `evt_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}

/**
 * Analytics SDK with sequential event queue.
 * 
 * Features:
 * - Events are queued and sent sequentially
 * - Simulated network delays and failures
 * - Automatic retry with configurable cap
 * - Optional batching of events
 * - Flush interval for automatic sending
 */
export class AnalyticsSDK {
  private queue: AnalyticsEvent[] = [];
  private processing: boolean = false;
  private config: Required<AnalyticsConfig>;
  private flushTimer: ReturnType<typeof setInterval> | null = null;
  private sendAttemptCount: number = 0;

  constructor(config: AnalyticsConfig = {}) {
    this.config = {
      endpoint: config.endpoint ?? 'https://api.analytics.example.com/events',
      maxRetries: config.maxRetries ?? 3,
      batchSize: config.batchSize ?? 1,
      flushInterval: config.flushInterval ?? 5000,
      sendDelay: config.sendDelay ?? 1000,
      failureRate: config.failureRate ?? 0.2,
      onEventSent: config.onEventSent ?? (() => {}),
      onEventFailed: config.onEventFailed ?? (() => {})
    };

    // Start auto-flush timer
    this.startFlushTimer();
  }

  /**
   * Logs an analytics event.
   * The event is queued and will be sent sequentially.
   */
  logEvent(name: string, properties: Record<string, unknown> = {}): string {
    const event: AnalyticsEvent = {
      id: generateId(),
      name,
      properties,
      timestamp: Date.now()
    };

    this.queue.push(event);

    // Check if we should send immediately (batch size reached)
    if (this.queue.length >= this.config.batchSize) {
      this.processQueue();
    }

    return event.id;
  }

  /**
   * Manually triggers sending of queued events.
   */
  async flush(): Promise<void> {
    await this.processQueue();
  }

  /**
   * Processes the event queue sequentially.
   */
  private async processQueue(): Promise<void> {
    if (this.processing || this.queue.length === 0) {
      return;
    }

    this.processing = true;

    while (this.queue.length > 0) {
      // Get batch of events
      const batch = this.queue.splice(0, this.config.batchSize);
      
      // Process each event in the batch
      for (const event of batch) {
        await this.sendEventWithRetry(event);
      }
    }

    this.processing = false;
  }

  /**
   * Sends an event with retry logic.
   */
  private async sendEventWithRetry(event: AnalyticsEvent): Promise<boolean> {
    let lastError: Error | undefined;

    for (let attempt = 0; attempt <= this.config.maxRetries; attempt++) {
      try {
        await this.sendEvent(event);
        this.config.onEventSent(event);
        return true;
      } catch (error) {
        lastError = error instanceof Error ? error : new Error(String(error));

        // Wait before retry (exponential backoff)
        if (attempt < this.config.maxRetries) {
          await delay(Math.pow(2, attempt) * 500);
        }
      }
    }

    // All retries exhausted
    this.config.onEventFailed(event, lastError!);
    return false;
  }

  /**
   * Simulates sending an event to the server.
   * Has configurable delay and failure rate.
   */
  private async sendEvent(event: AnalyticsEvent): Promise<void> {
    // Simulate network delay
    await delay(this.config.sendDelay);

    // Increment attempt counter
    this.sendAttemptCount++;

    // Simulate failure every 5th attempt
    if (this.sendAttemptCount % 5 === 0) {
      throw new Error(`Network error: Failed to send event ${event.id}`);
    }

    // Random failure based on failure rate
    if (Math.random() < this.config.failureRate) {
      throw new Error(`Random failure: Failed to send event ${event.id}`);
    }

    // Success - in real implementation, this would be an HTTP request
    console.log(`[Analytics] Event sent: ${event.name}`, event.properties);
  }

  /**
   * Starts the automatic flush timer.
   */
  private startFlushTimer(): void {
    if (this.flushTimer) {
      return;
    }

    this.flushTimer = setInterval(() => {
      this.processQueue();
    }, this.config.flushInterval);
  }

  /**
   * Stops the automatic flush timer.
   */
  stopFlushTimer(): void {
    if (this.flushTimer) {
      clearInterval(this.flushTimer);
      this.flushTimer = null;
    }
  }

  /**
   * Returns the number of queued events.
   */
  get queueSize(): number {
    return this.queue.length;
  }

  /**
   * Returns whether events are currently being processed.
   */
  get isProcessing(): boolean {
    return this.processing;
  }

  /**
   * Clears all queued events.
   */
  clear(): void {
    this.queue = [];
  }

  /**
   * Disposes the SDK, flushing remaining events and stopping timers.
   */
  async dispose(): Promise<void> {
    this.stopFlushTimer();
    await this.flush();
  }
}

/**
 * Batching analytics SDK that groups events before sending.
 */
export class BatchingAnalyticsSDK {
  private queue: AnalyticsEvent[] = [];
  private flushTimer: ReturnType<typeof setTimeout> | null = null;
  private maxBatchSize: number;
  private maxWaitTime: number;
  private sendBatch: (events: AnalyticsEvent[]) => Promise<void>;

  constructor(config: {
    maxBatchSize: number;
    maxWaitTime: number;
    sendBatch: (events: AnalyticsEvent[]) => Promise<void>;
  }) {
    this.maxBatchSize = config.maxBatchSize;
    this.maxWaitTime = config.maxWaitTime;
    this.sendBatch = config.sendBatch;
  }

  /**
   * Logs an event to the batch queue.
   */
  logEvent(name: string, properties: Record<string, unknown> = {}): void {
    const event: AnalyticsEvent = {
      id: generateId(),
      name,
      properties,
      timestamp: Date.now()
    };

    this.queue.push(event);

    // Start timer on first event
    if (this.queue.length === 1) {
      this.startTimer();
    }

    // Flush if batch size reached
    if (this.queue.length >= this.maxBatchSize) {
      this.flush();
    }
  }

  /**
   * Flushes the current batch.
   */
  async flush(): Promise<void> {
    this.clearTimer();

    if (this.queue.length === 0) {
      return;
    }

    const batch = this.queue;
    this.queue = [];

    try {
      await this.sendBatch(batch);
    } catch (error) {
      // Re-queue failed events at the front
      this.queue = [...batch, ...this.queue];
      throw error;
    }
  }

  private startTimer(): void {
    if (this.flushTimer) {
      return;
    }

    this.flushTimer = setTimeout(() => {
      this.flushTimer = null;
      this.flush();
    }, this.maxWaitTime);
  }

  private clearTimer(): void {
    if (this.flushTimer) {
      clearTimeout(this.flushTimer);
      this.flushTimer = null;
    }
  }

  get queueSize(): number {
    return this.queue.length;
  }
}

/**
 * Creates a simple analytics tracker with common event types.
 */
export function createAnalyticsTracker(config?: AnalyticsConfig) {
  const sdk = new AnalyticsSDK(config);

  return {
    // Page views
    trackPageView(pageName: string, properties?: Record<string, unknown>) {
      return sdk.logEvent('page_view', { page: pageName, ...properties });
    },

    // User actions
    trackClick(elementId: string, properties?: Record<string, unknown>) {
      return sdk.logEvent('click', { element: elementId, ...properties });
    },

    // Errors
    trackError(error: Error, properties?: Record<string, unknown>) {
      return sdk.logEvent('error', {
        message: error.message,
        stack: error.stack,
        ...properties
      });
    },

    // Custom events
    track(name: string, properties?: Record<string, unknown>) {
      return sdk.logEvent(name, properties);
    },

    // Control
    flush: () => sdk.flush(),
    dispose: () => sdk.dispose(),
    get queueSize() { return sdk.queueSize; }
  };
}

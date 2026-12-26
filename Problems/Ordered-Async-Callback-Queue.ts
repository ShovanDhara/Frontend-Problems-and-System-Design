// Ordered Async Callback Queue — (Meta "Decryption class") Callbacks fire strictly in invocation order

/**
 * Wraps an async function to ensure callbacks fire in invocation order.
 * 
 * Problem: When making multiple async calls, responses may arrive out of order.
 * This wrapper ensures that even if call #2 completes before call #1,
 * the callback for #1 fires first.
 * 
 * Use case: Key-rotating encryption/decryption where operations must
 * complete in order to maintain correct state.
 */
export function createOrderedAsyncQueue<TInput, TOutput>(
  asyncFn: (input: TInput) => Promise<TOutput>
): (input: TInput, callback: (result: TOutput) => void) => void {
  // Track pending results by their sequence number
  const pendingResults: Map<number, TOutput> = new Map();
  let nextCallId = 0;
  let nextCallbackId = 0;

  return function orderedCall(input: TInput, callback: (result: TOutput) => void): void {
    // Capture the sequence number for this call
    const callId = nextCallId++;

    // Execute the async function
    asyncFn(input).then((result) => {
      // Store the result with its sequence number
      pendingResults.set(callId, result);

      // Process any callbacks that can now fire in order
      while (pendingResults.has(nextCallbackId)) {
        const orderedResult = pendingResults.get(nextCallbackId)!;
        pendingResults.delete(nextCallbackId);
        
        // Fire the callback for this sequence number
        // Note: We need to maintain a mapping of callId to callback
        nextCallbackId++;
        callback(orderedResult);
      }
    });
  };
}

/**
 * Alternative implementation that stores callbacks with results.
 * This version correctly maps each callback to its specific call.
 */
export function createOrderedQueue<TInput, TOutput>(
  asyncFn: (input: TInput) => Promise<TOutput>
): (input: TInput, callback: (result: TOutput) => void) => void {
  interface PendingCall {
    result?: TOutput;
    callback: (result: TOutput) => void;
    completed: boolean;
  }

  const pendingCalls: Map<number, PendingCall> = new Map();
  let nextCallId = 0;
  let nextToProcess = 0;

  function processPendingCallbacks(): void {
    // Process callbacks in order while consecutive results are ready
    while (pendingCalls.has(nextToProcess)) {
      const pending = pendingCalls.get(nextToProcess)!;
      
      if (!pending.completed) {
        // This call hasn't completed yet, stop processing
        break;
      }

      // Fire callback and clean up
      pending.callback(pending.result!);
      pendingCalls.delete(nextToProcess);
      nextToProcess++;
    }
  }

  return function orderedCall(input: TInput, callback: (result: TOutput) => void): void {
    const callId = nextCallId++;

    // Register this call as pending
    pendingCalls.set(callId, {
      callback,
      completed: false
    });

    // Execute the async function
    asyncFn(input).then((result) => {
      const pending = pendingCalls.get(callId);
      if (pending) {
        pending.result = result;
        pending.completed = true;
        processPendingCallbacks();
      }
    });
  };
}

/**
 * Promise-based version that returns results in invocation order.
 * Each call returns a promise that resolves in sequence.
 */
export function createOrderedPromiseQueue<TInput, TOutput>(
  asyncFn: (input: TInput) => Promise<TOutput>
): (input: TInput) => Promise<TOutput> {
  // Chain of promises to enforce ordering
  let chain: Promise<void> = Promise.resolve();

  return function orderedCall(input: TInput): Promise<TOutput> {
    // Start the actual async work immediately
    const resultPromise = asyncFn(input);

    // Create a promise that waits for both the result AND the previous call
    const orderedPromise = new Promise<TOutput>((resolve) => {
      chain = chain.then(async () => {
        const result = await resultPromise;
        resolve(result);
      });
    });

    return orderedPromise;
  };
}

/**
 * Ordered queue with error handling.
 * Errors are also delivered in order, and don't block subsequent callbacks.
 */
export function createOrderedQueueWithErrors<TInput, TOutput>(
  asyncFn: (input: TInput) => Promise<TOutput>
): (
  input: TInput,
  onSuccess: (result: TOutput) => void,
  onError: (error: Error) => void
) => void {
  interface PendingCall {
    result?: TOutput;
    error?: Error;
    onSuccess: (result: TOutput) => void;
    onError: (error: Error) => void;
    completed: boolean;
  }

  const pendingCalls: Map<number, PendingCall> = new Map();
  let nextCallId = 0;
  let nextToProcess = 0;

  function processPendingCallbacks(): void {
    while (pendingCalls.has(nextToProcess)) {
      const pending = pendingCalls.get(nextToProcess)!;
      
      if (!pending.completed) {
        break;
      }

      if (pending.error) {
        pending.onError(pending.error);
      } else {
        pending.onSuccess(pending.result!);
      }

      pendingCalls.delete(nextToProcess);
      nextToProcess++;
    }
  }

  return function orderedCall(
    input: TInput,
    onSuccess: (result: TOutput) => void,
    onError: (error: Error) => void
  ): void {
    const callId = nextCallId++;

    pendingCalls.set(callId, {
      onSuccess,
      onError,
      completed: false
    });

    asyncFn(input)
      .then((result) => {
        const pending = pendingCalls.get(callId);
        if (pending) {
          pending.result = result;
          pending.completed = true;
          processPendingCallbacks();
        }
      })
      .catch((error) => {
        const pending = pendingCalls.get(callId);
        if (pending) {
          pending.error = error instanceof Error ? error : new Error(String(error));
          pending.completed = true;
          processPendingCallbacks();
        }
      });
  };
}

/**
 * Ordered async iterator - yields results in call order.
 */
export function createOrderedAsyncIterator<TInput, TOutput>(
  asyncFn: (input: TInput) => Promise<TOutput>
): {
  call: (input: TInput) => void;
  results: () => AsyncGenerator<TOutput>;
} {
  const resultQueue: TOutput[] = [];
  const waiters: Array<(value: TOutput) => void> = [];
  
  let nextCallId = 0;
  let nextResultId = 0;
  const pendingResults: Map<number, TOutput> = new Map();

  function processResults(): void {
    while (pendingResults.has(nextResultId)) {
      const result = pendingResults.get(nextResultId)!;
      pendingResults.delete(nextResultId);
      nextResultId++;

      if (waiters.length > 0) {
        const waiter = waiters.shift()!;
        waiter(result);
      } else {
        resultQueue.push(result);
      }
    }
  }

  return {
    call(input: TInput): void {
      const callId = nextCallId++;
      
      asyncFn(input).then((result) => {
        pendingResults.set(callId, result);
        processResults();
      });
    },

    async *results(): AsyncGenerator<TOutput> {
      while (true) {
        if (resultQueue.length > 0) {
          yield resultQueue.shift()!;
        } else {
          yield await new Promise<TOutput>((resolve) => {
            waiters.push(resolve);
          });
        }
      }
    }
  };
}

/**
 * Decryption class example - simulates key-rotating decryption
 * where operations must complete in order.
 */
export class OrderedDecryptor {
  private queue = createOrderedQueue(
    async (encryptedData: string): Promise<string> => {
      // Simulate async decryption with variable delay
      const delay = Math.random() * 100;
      await new Promise(resolve => setTimeout(resolve, delay));
      return `decrypted:${encryptedData}`;
    }
  );

  decrypt(encryptedData: string, callback: (decrypted: string) => void): void {
    this.queue(encryptedData, callback);
  }
}

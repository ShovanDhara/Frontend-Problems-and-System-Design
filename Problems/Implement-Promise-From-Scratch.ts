// Implement Promise From Scratch — (Airbnb) State Machine, queueMicrotask, then/catch/finally, Promise.all/any, abort()

/**
 * Possible states of a Promise.
 * Once settled (fulfilled or rejected), the state cannot change.
 */
type PromiseState = 'pending' | 'fulfilled' | 'rejected';

/**
 * Handler registered via then/catch.
 */
interface Handler<T, R> {
  onFulfilled?: (value: T) => R | PromiseLike<R>;
  onRejected?: (reason: unknown) => R | PromiseLike<R>;
  resolve: (value: R | PromiseLike<R>) => void;
  reject: (reason: unknown) => void;
}

/**
 * Custom Promise implementation following the Promises/A+ specification.
 * 
 * Key concepts:
 * - State machine with three states: pending, fulfilled, rejected
 * - Handlers are queued and executed asynchronously via microtasks
 * - then() returns a new Promise enabling chaining
 * - Value/reason is immutable once settled
 */
export class MyPromise<T> {
  private state: PromiseState = 'pending';
  private value: T | undefined = undefined;
  private reason: unknown = undefined;
  private handlers: Handler<T, unknown>[] = [];
  
  constructor(executor: (resolve: (value: T | PromiseLike<T>) => void, reject: (reason: unknown) => void) => void) {
    // Bind resolve and reject to ensure correct 'this' context
    const resolve = (value: T | PromiseLike<T>) => this.resolvePromise(value);
    const reject = (reason: unknown) => this.rejectPromise(reason);
    
    try {
      // Execute the executor immediately
      executor(resolve, reject);
    } catch (error) {
      // If executor throws, reject the promise
      reject(error);
    }
  }
  
  /**
   * Internal resolve handler.
   * Handles thenable values by waiting for them to settle.
   */
  private resolvePromise(value: T | PromiseLike<T>): void {
    // Can't resolve with the promise itself
    if ((value as unknown) === this) {
      this.rejectPromise(new TypeError('Cannot resolve promise with itself'));
      return;
    }
    
    // If already settled, ignore
    if (this.state !== 'pending') {
      return;
    }
    
    // Handle thenable values (including other Promises)
    if (value !== null && (typeof value === 'object' || typeof value === 'function')) {
      let then: ((onFulfilled: (value: T) => void, onRejected: (reason: unknown) => void) => void) | undefined;
      
      try {
        then = (value as PromiseLike<T>).then;
      } catch (error) {
        // If accessing .then throws, reject
        this.rejectPromise(error);
        return;
      }
      
      if (typeof then === 'function') {
        // It's a thenable - resolve with its eventual value
        let settled = false;
        
        try {
          then.call(
            value,
            (resolveValue: T) => {
              if (!settled) {
                settled = true;
                this.resolvePromise(resolveValue);
              }
            },
            (rejectReason: unknown) => {
              if (!settled) {
                settled = true;
                this.rejectPromise(rejectReason);
              }
            }
          );
        } catch (error) {
          if (!settled) {
            this.rejectPromise(error);
          }
        }
        return;
      }
    }
    
    // Plain value - fulfill the promise
    this.state = 'fulfilled';
    this.value = value as T;
    this.executeHandlers();
  }
  
  /**
   * Internal reject handler.
   */
  private rejectPromise(reason: unknown): void {
    if (this.state !== 'pending') {
      return;
    }
    
    this.state = 'rejected';
    this.reason = reason;
    this.executeHandlers();
  }
  
  /**
   * Executes all queued handlers asynchronously.
   */
  private executeHandlers(): void {
    // Use queueMicrotask for proper async execution
    queueMicrotask(() => {
      for (const handler of this.handlers) {
        this.executeHandler(handler);
      }
      this.handlers = [];
    });
  }
  
  /**
   * Executes a single handler.
   */
  private executeHandler<R>(handler: Handler<T, R>): void {
    if (this.state === 'fulfilled') {
      if (handler.onFulfilled) {
        try {
          const result = handler.onFulfilled(this.value!);
          handler.resolve(result);
        } catch (error) {
          handler.reject(error);
        }
      } else {
        // No handler - pass through the value
        handler.resolve(this.value as unknown as R);
      }
    } else if (this.state === 'rejected') {
      if (handler.onRejected) {
        try {
          const result = handler.onRejected(this.reason);
          handler.resolve(result);
        } catch (error) {
          handler.reject(error);
        }
      } else {
        // No handler - pass through the rejection
        handler.reject(this.reason);
      }
    }
  }
  
  /**
   * Registers fulfillment and/or rejection handlers.
   * Returns a new Promise that resolves to the handler's return value.
   */
  then<R1 = T, R2 = never>(
    onFulfilled?: ((value: T) => R1 | PromiseLike<R1>) | null,
    onRejected?: ((reason: unknown) => R2 | PromiseLike<R2>) | null
  ): MyPromise<R1 | R2> {
    return new MyPromise<R1 | R2>((resolve, reject) => {
      const handler: Handler<T, unknown> = {
        onFulfilled: onFulfilled || undefined,
        onRejected: onRejected || undefined,
        resolve: resolve as (value: unknown) => void,
        reject
      };
      
      if (this.state === 'pending') {
        // Queue the handler
        this.handlers.push(handler);
      } else {
        // Already settled - execute immediately (but still async)
        queueMicrotask(() => this.executeHandler(handler));
      }
    });
  }
  
  /**
   * Registers a rejection handler.
   * Equivalent to then(null, onRejected).
   */
  catch<R = never>(
    onRejected: (reason: unknown) => R | PromiseLike<R>
  ): MyPromise<T | R> {
    return this.then(null, onRejected);
  }
  
  /**
   * Registers a handler that runs regardless of outcome.
   * The returned Promise adopts the original promise's fate.
   */
  finally(onFinally: () => void): MyPromise<T> {
    return this.then(
      (value) => {
        onFinally();
        return value;
      },
      (reason) => {
        onFinally();
        throw reason;
      }
    );
  }
  
  /**
   * Creates a resolved Promise.
   */
  static resolve<T>(value: T | PromiseLike<T>): MyPromise<T> {
    if (value instanceof MyPromise) {
      return value;
    }
    return new MyPromise((resolve) => resolve(value));
  }
  
  /**
   * Creates a rejected Promise.
   */
  static reject<T = never>(reason: unknown): MyPromise<T> {
    return new MyPromise((_, reject) => reject(reason));
  }
  
  /**
   * Waits for all Promises to fulfill, or rejects if any rejects.
   * Returns array of results in the same order as input.
   */
  static all<T>(promises: Array<T | PromiseLike<T>>): MyPromise<T[]> {
    return new MyPromise((resolve, reject) => {
      if (promises.length === 0) {
        resolve([]);
        return;
      }
      
      const results: T[] = new Array(promises.length);
      let pending = promises.length;
      
      promises.forEach((promise, index) => {
        MyPromise.resolve(promise).then(
          (value) => {
            results[index] = value;
            pending--;
            if (pending === 0) {
              resolve(results);
            }
          },
          (reason) => {
            reject(reason);
          }
        );
      });
    });
  }
  
  /**
   * Fulfills when any Promise fulfills, or rejects when all reject.
   * Returns the first fulfilled value or an error with all rejections.
   */
  static any<T>(promises: Array<T | PromiseLike<T>>): MyPromise<T> {
    return new MyPromise((resolve, reject) => {
      if (promises.length === 0) {
        reject(new Error('All promises were rejected'));
        return;
      }
      
      const errors: unknown[] = new Array(promises.length);
      let rejected = 0;
      
      promises.forEach((promise, index) => {
        MyPromise.resolve(promise).then(
          (value) => {
            resolve(value);
          },
          (reason) => {
            errors[index] = reason;
            rejected++;
            if (rejected === promises.length) {
              const error = new Error('All promises were rejected');
              (error as Error & { errors: unknown[] }).errors = errors;
              reject(error);
            }
          }
        );
      });
    });
  }
  
  /**
   * Settles when the first Promise settles (fulfills or rejects).
   */
  static race<T>(promises: Array<T | PromiseLike<T>>): MyPromise<T> {
    return new MyPromise((resolve, reject) => {
      for (const promise of promises) {
        MyPromise.resolve(promise).then(resolve, reject);
      }
    });
  }
  
  /**
   * Waits for all Promises to settle and returns their outcomes.
   */
  static allSettled<T>(
    promises: Array<T | PromiseLike<T>>
  ): MyPromise<Array<PromiseSettledResult<T>>> {
    return new MyPromise((resolve) => {
      if (promises.length === 0) {
        resolve([]);
        return;
      }
      
      const results: PromiseSettledResult<T>[] = new Array(promises.length);
      let settled = 0;
      
      promises.forEach((promise, index) => {
        MyPromise.resolve(promise).then(
          (value) => {
            results[index] = { status: 'fulfilled', value };
            settled++;
            if (settled === promises.length) {
              resolve(results);
            }
          },
          (reason) => {
            results[index] = { status: 'rejected', reason };
            settled++;
            if (settled === promises.length) {
              resolve(results);
            }
          }
        );
      });
    });
  }
}

/**
 * AbortablePromise - Promise with cancellation support.
 * Uses AbortController for cancellation signaling.
 */
export class AbortablePromise<T> extends MyPromise<T> {
  private abortController: AbortController;
  
  constructor(
    executor: (
      resolve: (value: T | PromiseLike<T>) => void,
      reject: (reason: unknown) => void,
      signal: AbortSignal
    ) => void
  ) {
    const controller = new AbortController();
    
    super((resolve, reject) => {
      // Listen for abort signal
      controller.signal.addEventListener('abort', () => {
        reject(new DOMException('Aborted', 'AbortError'));
      });
      
      executor(resolve, reject, controller.signal);
    });
    
    this.abortController = controller;
  }
  
  /**
   * Aborts the Promise, causing it to reject with an AbortError.
   */
  abort(): void {
    this.abortController.abort();
  }
  
  /**
   * Returns the AbortSignal for this promise.
   */
  get signal(): AbortSignal {
    return this.abortController.signal;
  }
}

/**
 * Result types for allSettled.
 */
type PromiseSettledResult<T> =
  | { status: 'fulfilled'; value: T }
  | { status: 'rejected'; reason: unknown };

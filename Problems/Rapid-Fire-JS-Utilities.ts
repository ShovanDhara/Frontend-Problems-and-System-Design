// Rapid-Fire JS Utilities — once, classnames, call/apply/bind polyfills, yieldToMain, microtask/macrotask demo

/**
 * Creates a function that can only be called once.
 * Subsequent calls return the result of the first call.
 * 
 * Use cases: Initialization functions, singleton creation, one-time setup
 * 
 * @param fn - The function to wrap
 * @returns A function that only executes once
 */
export function once<T extends (...args: unknown[]) => unknown>(
  fn: T
): (...args: Parameters<T>) => ReturnType<T> {
  let called = false;
  let result: ReturnType<T>;
  
  return function(this: unknown, ...args: Parameters<T>): ReturnType<T> {
    if (!called) {
      called = true;
      result = fn.apply(this, args) as ReturnType<T>;
    }
    return result;
  };
}

/**
 * Utility for conditionally joining class names together.
 * Supports strings, objects with boolean values, arrays, and nested combinations.
 * Mimics the popular 'classnames' npm package.
 * 
 * @param args - Class names, objects, or arrays to combine
 * @returns Space-separated string of class names
 */
type ClassValue = string | number | boolean | undefined | null | ClassObject | ClassArray;
interface ClassObject { [key: string]: boolean | undefined | null }
interface ClassArray extends Array<ClassValue> {}

export function classnames(...args: ClassValue[]): string {
  const classes: string[] = [];
  
  for (const arg of args) {
    if (!arg) {
      // Skip falsy values (null, undefined, false, 0, '')
      continue;
    }
    
    if (typeof arg === 'string' || typeof arg === 'number') {
      // Direct string or number - add as class
      classes.push(String(arg));
    } else if (Array.isArray(arg)) {
      // Array - recursively process
      const inner = classnames(...arg);
      if (inner) {
        classes.push(inner);
      }
    } else if (typeof arg === 'object') {
      // Object - add keys where value is truthy
      for (const [key, value] of Object.entries(arg)) {
        if (value) {
          classes.push(key);
        }
      }
    }
  }
  
  return classes.join(' ');
}

/**
 * Polyfill for Function.prototype.call
 * Invokes a function with a specific 'this' context and individual arguments.
 * 
 * @param fn - The function to call
 * @param thisArg - The 'this' context
 * @param args - Arguments to pass to the function
 * @returns The function's return value
 */
export function myCall<T, R>(
  fn: (this: T, ...args: unknown[]) => R,
  thisArg: T,
  ...args: unknown[]
): R {
  // Handle null/undefined thisArg - in non-strict mode this would be globalThis
  const context = thisArg ?? globalThis;
  
  // Create a unique property to avoid collisions
  const fnKey = Symbol('fn');
  
  // Attach the function to the context object
  (context as Record<symbol, unknown>)[fnKey] = fn;
  
  // Call the function as a method of context (this becomes context)
  const result = (context as Record<symbol, (...args: unknown[]) => R>)[fnKey](...args);
  
  // Clean up
  delete (context as Record<symbol, unknown>)[fnKey];
  
  return result;
}

/**
 * Polyfill for Function.prototype.apply
 * Invokes a function with a specific 'this' context and arguments as an array.
 * 
 * @param fn - The function to call
 * @param thisArg - The 'this' context
 * @param argsArray - Array of arguments
 * @returns The function's return value
 */
export function myApply<T, R>(
  fn: (this: T, ...args: unknown[]) => R,
  thisArg: T,
  argsArray: unknown[] = []
): R {
  // Reuse myCall with spread arguments
  return myCall(fn, thisArg, ...argsArray);
}

/**
 * Polyfill for Function.prototype.bind
 * Creates a new function with a fixed 'this' context and optional pre-filled arguments.
 * 
 * @param fn - The function to bind
 * @param thisArg - The 'this' context to bind
 * @param boundArgs - Arguments to prepend to calls
 * @returns A bound function
 */
export function myBind<T, R>(
  fn: (this: T, ...args: unknown[]) => R,
  thisArg: T,
  ...boundArgs: unknown[]
): (...args: unknown[]) => R {
  return function(this: unknown, ...callArgs: unknown[]): R {
    // Combine bound args with call-time args
    const allArgs = [...boundArgs, ...callArgs];
    return myCall(fn, thisArg, ...allArgs) as R;
  };
}

/**
 * Yields to the main thread to prevent long-running tasks from blocking the UI.
 * Uses scheduler.yield() if available, falls back to setTimeout.
 * 
 * Use this in long loops to keep the UI responsive.
 */
export function yieldToMain(): Promise<void> {
  // Modern browsers have scheduler.yield()
  if (typeof scheduler !== 'undefined' && typeof scheduler.yield === 'function') {
    return scheduler.yield();
  }
  
  // Fallback using setTimeout which creates a macrotask
  return new Promise(resolve => setTimeout(resolve, 0));
}

/**
 * Processes items in chunks, yielding to the main thread between chunks.
 * Prevents long-running loops from blocking the UI.
 * 
 * @param items - Array of items to process
 * @param processor - Function to process each item
 * @param chunkSize - Number of items to process before yielding (default: 50)
 */
export async function processWithYield<T>(
  items: T[],
  processor: (item: T, index: number) => void,
  chunkSize: number = 50
): Promise<void> {
  for (let i = 0; i < items.length; i++) {
    processor(items[i], i);
    
    // Yield after each chunk
    if ((i + 1) % chunkSize === 0) {
      await yieldToMain();
    }
  }
}

/**
 * Demonstrates the execution order of microtasks vs macrotasks.
 * 
 * Microtasks (Promise callbacks, queueMicrotask) run before the next macrotask.
 * Macrotasks (setTimeout, setInterval, I/O) run in a queue with rendering between them.
 * 
 * @returns Array of execution order strings
 */
export function demonstrateMicrotaskMacrotask(): Promise<string[]> {
  return new Promise(resolve => {
    const order: string[] = [];
    
    // Macrotask - queued in macrotask queue
    setTimeout(() => {
      order.push('1. setTimeout (macrotask)');
      
      // Microtask inside macrotask - runs before next macrotask
      Promise.resolve().then(() => {
        order.push('2. Promise inside setTimeout (microtask)');
      });
    }, 0);
    
    // Microtask - runs before any macrotask
    Promise.resolve().then(() => {
      order.push('3. Promise.then (microtask)');
    });
    
    // Another microtask
    queueMicrotask(() => {
      order.push('4. queueMicrotask (microtask)');
    });
    
    // Synchronous
    order.push('5. Synchronous code');
    
    // Nested Promise
    Promise.resolve().then(() => {
      Promise.resolve().then(() => {
        order.push('6. Nested Promise (microtask)');
      });
    });
    
    // Another macrotask - runs after all microtasks
    setTimeout(() => {
      order.push('7. Second setTimeout (macrotask)');
      
      // Final macrotask to resolve
      setTimeout(() => {
        resolve(order);
      }, 0);
    }, 0);
  });
}

/**
 * Creates a deferred Promise - a Promise with exposed resolve and reject methods.
 * Useful when you need to resolve/reject a Promise from outside its executor.
 */
interface Deferred<T> {
  promise: Promise<T>;
  resolve: (value: T | PromiseLike<T>) => void;
  reject: (reason?: unknown) => void;
}

export function createDeferred<T>(): Deferred<T> {
  let resolve!: (value: T | PromiseLike<T>) => void;
  let reject!: (reason?: unknown) => void;
  
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  
  return { promise, resolve, reject };
}

/**
 * Memoizes a synchronous function based on its arguments.
 * Simple implementation using JSON.stringify for cache key.
 * 
 * @param fn - The function to memoize
 * @returns Memoized function
 */
export function memoize<T extends (...args: unknown[]) => unknown>(
  fn: T
): T {
  const cache = new Map<string, ReturnType<T>>();
  
  return function(this: unknown, ...args: Parameters<T>): ReturnType<T> {
    const key = JSON.stringify(args);
    
    if (cache.has(key)) {
      return cache.get(key)!;
    }
    
    const result = fn.apply(this, args) as ReturnType<T>;
    cache.set(key, result);
    return result;
  } as T;
}

/**
 * Composes multiple functions into a single function.
 * Executes right-to-left: compose(f, g, h)(x) = f(g(h(x)))
 * 
 * @param fns - Functions to compose
 * @returns Composed function
 */
export function compose<T>(...fns: Array<(arg: T) => T>): (arg: T) => T {
  return (arg: T) => fns.reduceRight((acc, fn) => fn(acc), arg);
}

/**
 * Pipes multiple functions into a single function.
 * Executes left-to-right: pipe(f, g, h)(x) = h(g(f(x)))
 * 
 * @param fns - Functions to pipe
 * @returns Piped function
 */
export function pipe<T>(...fns: Array<(arg: T) => T>): (arg: T) => T {
  return (arg: T) => fns.reduce((acc, fn) => fn(acc), arg);
}

/**
 * Curries a function - transforms f(a, b, c) to f(a)(b)(c).
 * Supports partial application at each step.
 * 
 * @param fn - The function to curry
 * @returns Curried function
 */
export function curry<T extends (...args: unknown[]) => unknown>(
  fn: T
): (...args: unknown[]) => unknown {
  return function curried(...args: unknown[]): unknown {
    if (args.length >= fn.length) {
      return fn(...args);
    }
    return (...moreArgs: unknown[]) => curried(...args, ...moreArgs);
  };
}

// Declare scheduler for TypeScript (not all environments have it)
declare const scheduler: { yield: () => Promise<void> } | undefined;

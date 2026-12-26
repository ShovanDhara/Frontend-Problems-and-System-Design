// Deep Clone and Deep Equal — Handles Objects, Arrays, Date, RegExp, Map, Set, and Circular References

/**
 * Creates a deep clone of any JavaScript value, handling:
 * - Primitives (returned as-is since they're immutable)
 * - Plain objects and arrays (recursively cloned)
 * - Date objects (new Date with same time)
 * - RegExp objects (new RegExp with same pattern and flags)
 * - Map and Set (recursively cloned contents)
 * - Circular references (tracked to prevent infinite loops)
 * 
 * Time Complexity: O(n) where n is total number of values in the structure
 * Space Complexity: O(n) for the cloned structure plus O(d) for recursion depth
 * 
 * @param value - Any value to deep clone
 * @param seen - WeakMap tracking visited objects to handle circular references
 * @returns Deep cloned copy of the value
 */
export function deepClone<T>(value: T, seen: WeakMap<object, unknown> = new WeakMap()): T {
  // Handle primitives and null (typeof null is 'object', so check explicitly)
  if (value === null || typeof value !== 'object') {
    return value;
  }

  // Handle circular references by checking if we've seen this object before
  if (seen.has(value as object)) {
    return seen.get(value as object) as T;
  }

  // Handle Date - create new Date with same timestamp
  if (value instanceof Date) {
    return new Date(value.getTime()) as unknown as T;
  }

  // Handle RegExp - create new RegExp with same pattern and flags
  if (value instanceof RegExp) {
    return new RegExp(value.source, value.flags) as unknown as T;
  }

  // Handle Map - create new Map with cloned keys and values
  if (value instanceof Map) {
    const clonedMap = new Map();
    // Register in seen map before recursing to handle circular refs within the Map
    seen.set(value, clonedMap);
    for (const [key, val] of value) {
      // Clone both keys and values (keys can be objects too)
      clonedMap.set(deepClone(key, seen), deepClone(val, seen));
    }
    return clonedMap as unknown as T;
  }

  // Handle Set - create new Set with cloned values
  if (value instanceof Set) {
    const clonedSet = new Set();
    seen.set(value, clonedSet);
    for (const item of value) {
      clonedSet.add(deepClone(item, seen));
    }
    return clonedSet as unknown as T;
  }

  // Handle Arrays
  if (Array.isArray(value)) {
    const clonedArray: unknown[] = [];
    // Register before recursing to handle circular references
    seen.set(value, clonedArray);
    for (let i = 0; i < value.length; i++) {
      clonedArray[i] = deepClone(value[i], seen);
    }
    return clonedArray as unknown as T;
  }

  // Handle plain objects
  const clonedObj: Record<string, unknown> = {};
  seen.set(value as object, clonedObj);
  
  // Clone all own enumerable properties
  for (const key of Object.keys(value as object)) {
    clonedObj[key] = deepClone((value as Record<string, unknown>)[key], seen);
  }

  // Also handle symbol keys
  for (const sym of Object.getOwnPropertySymbols(value as object)) {
    clonedObj[sym as unknown as string] = deepClone(
      (value as Record<symbol, unknown>)[sym],
      seen
    );
  }

  return clonedObj as T;
}

/**
 * Performs deep equality comparison between two values, handling:
 * - Primitives (strict equality)
 * - Objects and arrays (recursive property comparison)
 * - Date objects (compare timestamps)
 * - RegExp objects (compare source and flags)
 * - Map and Set (compare all entries)
 * - Circular references (tracked to prevent infinite loops)
 * - NaN (considers NaN equal to NaN, unlike ===)
 * 
 * @param a - First value to compare
 * @param b - Second value to compare
 * @param seenA - WeakMap tracking visited objects in 'a' for circular reference handling
 * @param seenB - WeakMap tracking visited objects in 'b' for circular reference handling
 * @returns True if values are deeply equal
 */
export function deepEqual(
  a: unknown,
  b: unknown,
  seenA: WeakMap<object, number> = new WeakMap(),
  seenB: WeakMap<object, number> = new WeakMap(),
  depth: number = 0
): boolean {
  // Strict equality handles primitives, same object references, and null
  if (a === b) {
    return true;
  }

  // Handle NaN (NaN !== NaN, but we want NaN to equal NaN)
  if (typeof a === 'number' && typeof b === 'number' && Number.isNaN(a) && Number.isNaN(b)) {
    return true;
  }

  // If either is null/undefined or not an object, they're not equal (already checked ===)
  if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object') {
    return false;
  }

  // Handle circular references - if we've seen both objects at the same depth, they match
  if (seenA.has(a) && seenB.has(b)) {
    return seenA.get(a) === seenB.get(b);
  }

  // If only one is in the seen map, structures differ
  if (seenA.has(a) || seenB.has(b)) {
    return false;
  }

  // Mark both as seen at current depth before recursing
  seenA.set(a, depth);
  seenB.set(b, depth);

  // Handle Date objects
  if (a instanceof Date && b instanceof Date) {
    return a.getTime() === b.getTime();
  }
  if (a instanceof Date || b instanceof Date) {
    return false; // One is Date, other isn't
  }

  // Handle RegExp objects
  if (a instanceof RegExp && b instanceof RegExp) {
    return a.source === b.source && a.flags === b.flags;
  }
  if (a instanceof RegExp || b instanceof RegExp) {
    return false;
  }

  // Handle Map objects
  if (a instanceof Map && b instanceof Map) {
    if (a.size !== b.size) {
      return false;
    }
    for (const [key, value] of a) {
      // Need to find matching key in b (keys could be objects)
      let found = false;
      for (const [keyB, valueB] of b) {
        if (deepEqual(key, keyB, seenA, seenB, depth + 1)) {
          if (!deepEqual(value, valueB, seenA, seenB, depth + 1)) {
            return false;
          }
          found = true;
          break;
        }
      }
      if (!found) {
        return false;
      }
    }
    return true;
  }
  if (a instanceof Map || b instanceof Map) {
    return false;
  }

  // Handle Set objects
  if (a instanceof Set && b instanceof Set) {
    if (a.size !== b.size) {
      return false;
    }
    // For each item in a, find a matching item in b
    for (const itemA of a) {
      let found = false;
      for (const itemB of b) {
        if (deepEqual(itemA, itemB, seenA, seenB, depth + 1)) {
          found = true;
          break;
        }
      }
      if (!found) {
        return false;
      }
    }
    return true;
  }
  if (a instanceof Set || b instanceof Set) {
    return false;
  }

  // Handle Arrays
  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length) {
      return false;
    }
    for (let i = 0; i < a.length; i++) {
      if (!deepEqual(a[i], b[i], seenA, seenB, depth + 1)) {
        return false;
      }
    }
    return true;
  }
  if (Array.isArray(a) || Array.isArray(b)) {
    return false; // One is array, other isn't
  }

  // Handle plain objects - compare own enumerable keys
  const keysA = Object.keys(a);
  const keysB = Object.keys(b);

  if (keysA.length !== keysB.length) {
    return false;
  }

  // Check all keys from a exist in b with equal values
  for (const key of keysA) {
    if (!Object.prototype.hasOwnProperty.call(b, key)) {
      return false;
    }
    if (!deepEqual(
      (a as Record<string, unknown>)[key],
      (b as Record<string, unknown>)[key],
      seenA,
      seenB,
      depth + 1
    )) {
      return false;
    }
  }

  // Also compare symbol keys
  const symbolsA = Object.getOwnPropertySymbols(a);
  const symbolsB = Object.getOwnPropertySymbols(b);

  if (symbolsA.length !== symbolsB.length) {
    return false;
  }

  for (const sym of symbolsA) {
    if (!Object.prototype.hasOwnProperty.call(b, sym)) {
      return false;
    }
    if (!deepEqual(
      (a as Record<symbol, unknown>)[sym],
      (b as Record<symbol, unknown>)[sym],
      seenA,
      seenB,
      depth + 1
    )) {
      return false;
    }
  }

  return true;
}

/**
 * Lightweight deep clone using JSON serialization.
 * Faster for simple structures but doesn't handle:
 * - Circular references (throws error)
 * - Functions, undefined, Symbol (omitted)
 * - Date (becomes string), RegExp (becomes {}), Map/Set (become {})
 * 
 * Use only when you know the data is JSON-serializable.
 * 
 * @param value - JSON-serializable value to clone
 * @returns Deep cloned copy
 */
export function deepCloneJSON<T>(value: T): T {
  return JSON.parse(JSON.stringify(value));
}

/**
 * Creates a deep clone using structuredClone (modern browsers/Node 17+).
 * Handles more types than JSON but still has limitations with functions.
 * 
 * @param value - Value to clone
 * @returns Deep cloned copy
 */
export function deepCloneStructured<T>(value: T): T {
  // structuredClone is available in modern environments
  if (typeof structuredClone === 'function') {
    return structuredClone(value);
  }
  // Fallback to our custom implementation
  return deepClone(value);
}

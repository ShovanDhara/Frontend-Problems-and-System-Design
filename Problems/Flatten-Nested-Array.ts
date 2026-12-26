// Flatten Nested Array — Recursive, Iterative Stack, and Configurable Depth Limit Solutions

/**
 * Type definition for a nested array that can contain numbers or more nested arrays.
 * This recursive type accurately represents arrays of arbitrary nesting depth.
 */
type NestedArray = (number | NestedArray)[];

/**
 * Recursively flattens a nested array to a single-level array.
 * This is the most intuitive approach and works well for moderate nesting depths.
 * 
 * Time Complexity: O(n) where n is total number of elements including nested ones
 * Space Complexity: O(d) call stack where d is maximum nesting depth, plus O(n) for result
 * 
 * @param arr - The nested array to flatten
 * @returns A single-level array containing all numbers in original order
 */
export function flattenRecursive(arr: NestedArray): number[] {
  const result: number[] = [];

  for (const item of arr) {
    if (Array.isArray(item)) {
      // If item is an array, recursively flatten it and spread into result
      // We use spread instead of push(...) to avoid stack overflow on large sub-arrays
      result.push(...flattenRecursive(item));
    } else {
      // Base case: item is a number, directly add to result
      result.push(item);
    }
  }

  return result;
}

/**
 * Flattens a nested array using an iterative approach with an explicit stack.
 * This avoids call stack overflow for deeply nested arrays (solves recursion limit issue).
 * 
 * Key insight: We track position in each nested array using [array, index] pairs,
 * allowing us to resume processing after diving into a nested array.
 * 
 * Time Complexity: O(n) where n is total number of elements
 * Space Complexity: O(d) for the stack where d is maximum nesting depth
 * 
 * @param arr - The nested array to flatten
 * @returns A single-level array containing all numbers in original order
 */
export function flattenIterative(arr: NestedArray): number[] {
  const result: number[] = [];
  // Stack of [array, index] pairs - tracks position in each nested array
  const stack: [NestedArray, number][] = [[arr, 0]];

  while (stack.length > 0) {
    // Peek at current array and its processing index
    const [currentArr, index] = stack[stack.length - 1];

    if (index >= currentArr.length) {
      // Finished processing this array, pop it off and continue with parent
      stack.pop();
      continue;
    }

    // Increment the index for next iteration before processing current item
    stack[stack.length - 1][1]++;

    const item = currentArr[index];
    if (Array.isArray(item)) {
      // Push nested array onto stack to process it depth-first
      stack.push([item, 0]);
    } else {
      // It's a number, add to result maintaining left-to-right order
      result.push(item);
    }
  }

  return result;
}

/**
 * Flattens a nested array up to a specified depth limit.
 * Depth 0 returns the original array, depth 1 flattens one level, etc.
 * depth = Infinity gives complete flattening (like Array.prototype.flat(Infinity)).
 * 
 * This is useful when you want partial flattening for grouped data structures.
 * 
 * Time Complexity: O(n) where n is total elements up to the depth limit
 * Space Complexity: O(d) call stack where d is min(actual depth, depth limit)
 * 
 * @param arr - The nested array to flatten
 * @param depth - Maximum nesting levels to flatten (default: 1, like native flat())
 * @returns Array flattened up to the specified depth
 */
export function flattenWithDepth(arr: NestedArray, depth: number = 1): (number | NestedArray)[] {
  // Base case: if depth is 0 or negative, return shallow copy without flattening
  if (depth < 1) {
    return [...arr];
  }

  const result: (number | NestedArray)[] = [];

  for (const item of arr) {
    if (Array.isArray(item)) {
      if (depth === 1) {
        // At depth 1, spread the array's contents but don't recurse deeper
        result.push(...item);
      } else {
        // Recurse with reduced depth for nested arrays
        result.push(...flattenWithDepth(item, depth - 1));
      }
    } else {
      // Numbers are always added directly regardless of depth
      result.push(item);
    }
  }

  return result;
}

/**
 * Generator-based flatten for memory efficiency on very large arrays.
 * Yields elements one at a time instead of building full result array.
 * 
 * Useful when processing elements in a streaming fashion or when
 * the flattened result would be too large to hold in memory.
 * 
 * @param arr - The nested array to flatten
 * @yields Individual numbers from the nested structure in order
 */
export function* flattenGenerator(arr: NestedArray): Generator<number> {
  for (const item of arr) {
    if (Array.isArray(item)) {
      // Delegate to recursive generator for nested arrays using yield*
      yield* flattenGenerator(item);
    } else {
      // Yield individual number
      yield item;
    }
  }
}

/**
 * Flatten using reduce - a functional programming approach.
 * Concise but creates intermediate arrays at each concatenation step.
 * Best for smaller arrays where code clarity is prioritized over performance.
 * 
 * @param arr - The nested array to flatten
 * @returns A single-level array containing all numbers
 */
export function flattenReduce(arr: NestedArray): number[] {
  return arr.reduce<number[]>((acc, item) => {
    if (Array.isArray(item)) {
      // Recursively flatten and concatenate to accumulator
      return acc.concat(flattenReduce(item));
    }
    // Push single number to accumulator
    acc.push(item);
    return acc;
  }, []);
}

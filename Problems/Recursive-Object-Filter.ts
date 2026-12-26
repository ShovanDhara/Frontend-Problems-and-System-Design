// Recursive Object Filter — (Amazon) Filter nested objects/arrays by predicate without mutation, drop empty branches

/**
 * Predicate function type for filtering values.
 * Receives the value, its key (or index for arrays), and the parent object.
 */
type FilterPredicate = (
  value: unknown,
  key: string | number,
  parent: unknown
) => boolean;

/**
 * Recursively filters a nested object/array structure by a predicate.
 * 
 * Features:
 * - Does not mutate the original input
 * - Works on nested objects and arrays
 * - Drops empty branches (empty objects/arrays after filtering)
 * - Preserves the structure where values pass the predicate
 * 
 * @param input - The object or array to filter
 * @param predicate - Function that returns true for values to keep
 * @param dropEmptyBranches - Whether to remove empty objects/arrays (default: true)
 * @returns Filtered copy of the input, or undefined if completely filtered out
 */
export function recursiveFilter<T>(
  input: T,
  predicate: FilterPredicate,
  dropEmptyBranches: boolean = true
): T | undefined {
  return filterValue(input, predicate, '', null, dropEmptyBranches) as T | undefined;
}

/**
 * Internal recursive filter function.
 */
function filterValue(
  value: unknown,
  predicate: FilterPredicate,
  key: string | number,
  parent: unknown,
  dropEmptyBranches: boolean
): unknown {
  // For primitives, just apply the predicate
  if (value === null || typeof value !== 'object') {
    return predicate(value, key, parent) ? value : undefined;
  }

  // Handle arrays
  if (Array.isArray(value)) {
    const filtered: unknown[] = [];
    
    for (let i = 0; i < value.length; i++) {
      const item = value[i];
      
      // First check if this item passes the predicate at the array level
      if (!predicate(item, i, value)) {
        continue;
      }
      
      // Recursively filter the item
      const filteredItem = filterValue(item, predicate, i, value, dropEmptyBranches);
      
      // Only add if it wasn't filtered out
      if (filteredItem !== undefined) {
        filtered.push(filteredItem);
      }
    }
    
    // Drop empty arrays if configured
    if (dropEmptyBranches && filtered.length === 0) {
      return undefined;
    }
    
    return filtered;
  }

  // Handle objects
  const filtered: Record<string, unknown> = {};
  let hasProperties = false;
  
  for (const objKey of Object.keys(value)) {
    const objValue = (value as Record<string, unknown>)[objKey];
    
    // First check if this key-value passes the predicate
    if (!predicate(objValue, objKey, value)) {
      continue;
    }
    
    // Recursively filter the value
    const filteredValue = filterValue(objValue, predicate, objKey, value, dropEmptyBranches);
    
    // Only add if it wasn't filtered out
    if (filteredValue !== undefined) {
      filtered[objKey] = filteredValue;
      hasProperties = true;
    }
  }
  
  // Drop empty objects if configured
  if (dropEmptyBranches && !hasProperties) {
    return undefined;
  }
  
  return filtered;
}

/**
 * Filters an object by value type.
 * Keeps only values of the specified type(s).
 */
export function filterByType<T extends object>(
  input: T,
  types: Array<'string' | 'number' | 'boolean' | 'object' | 'array' | 'null'>
): Partial<T> | undefined {
  const typeChecks = {
    string: (v: unknown) => typeof v === 'string',
    number: (v: unknown) => typeof v === 'number',
    boolean: (v: unknown) => typeof v === 'boolean',
    object: (v: unknown) => typeof v === 'object' && v !== null && !Array.isArray(v),
    array: (v: unknown) => Array.isArray(v),
    null: (v: unknown) => v === null
  };

  const predicate: FilterPredicate = (value) => {
    // Always traverse into objects and arrays
    if (typeof value === 'object' && value !== null) {
      return true;
    }
    // Check if primitive matches any of the specified types
    return types.some(type => typeChecks[type](value));
  };

  return recursiveFilter(input, predicate) as Partial<T> | undefined;
}

/**
 * Filters out null and undefined values from nested structure.
 */
export function filterNullish<T extends object>(input: T): T | undefined {
  const predicate: FilterPredicate = (value) => {
    return value !== null && value !== undefined;
  };
  
  return recursiveFilter(input, predicate) as T | undefined;
}

/**
 * Filters an object to only include specified keys (at any level).
 */
export function filterByKeys<T extends object>(
  input: T,
  allowedKeys: Set<string> | string[]
): Partial<T> | undefined {
  const keySet = allowedKeys instanceof Set ? allowedKeys : new Set(allowedKeys);
  
  const predicate: FilterPredicate = (value, key) => {
    // For array indices, always include
    if (typeof key === 'number') {
      return true;
    }
    // For object keys, check if allowed
    return keySet.has(key);
  };

  return recursiveFilter(input, predicate) as Partial<T> | undefined;
}

/**
 * Filters an object to exclude specified keys (at any level).
 */
export function filterExcludeKeys<T extends object>(
  input: T,
  excludedKeys: Set<string> | string[]
): Partial<T> | undefined {
  const keySet = excludedKeys instanceof Set ? excludedKeys : new Set(excludedKeys);
  
  const predicate: FilterPredicate = (value, key) => {
    if (typeof key === 'number') {
      return true;
    }
    return !keySet.has(key);
  };

  return recursiveFilter(input, predicate) as Partial<T> | undefined;
}

/**
 * Filters by a path pattern (supports wildcards).
 * Example: "user.*.email" matches "user.john.email", "user.jane.email"
 */
export function filterByPath<T extends object>(
  input: T,
  patterns: string[]
): Partial<T> | undefined {
  // Convert patterns to regex
  const regexPatterns = patterns.map(pattern => {
    const escaped = pattern
      .replace(/[.+?^${}()|[\]\\]/g, '\\$&')
      .replace(/\*/g, '[^.]+');
    return new RegExp(`^${escaped}$`);
  });

  // Track current path during recursion
  function filterWithPath(
    value: unknown,
    currentPath: string
  ): unknown {
    if (value === null || typeof value !== 'object') {
      // Check if this path matches any pattern
      const matches = regexPatterns.some(re => re.test(currentPath));
      return matches ? value : undefined;
    }

    if (Array.isArray(value)) {
      const filtered: unknown[] = [];
      for (let i = 0; i < value.length; i++) {
        const itemPath = currentPath ? `${currentPath}.${i}` : String(i);
        const filteredItem = filterWithPath(value[i], itemPath);
        if (filteredItem !== undefined) {
          filtered.push(filteredItem);
        }
      }
      return filtered.length > 0 ? filtered : undefined;
    }

    const filtered: Record<string, unknown> = {};
    let hasProps = false;
    
    for (const key of Object.keys(value)) {
      const keyPath = currentPath ? `${currentPath}.${key}` : key;
      const filteredValue = filterWithPath((value as Record<string, unknown>)[key], keyPath);
      
      if (filteredValue !== undefined) {
        filtered[key] = filteredValue;
        hasProps = true;
      }
    }
    
    return hasProps ? filtered : undefined;
  }

  return filterWithPath(input, '') as Partial<T> | undefined;
}

/**
 * Maps and filters in one pass - applies a transform function and filters out undefined results.
 */
export function recursiveMapFilter<T extends object>(
  input: T,
  transform: (value: unknown, key: string | number, parent: unknown) => unknown
): T | undefined {
  function process(
    value: unknown,
    key: string | number,
    parent: unknown
  ): unknown {
    // Apply transform first
    const transformed = transform(value, key, parent);
    
    // If transform returned undefined, filter out
    if (transformed === undefined) {
      return undefined;
    }

    // For non-objects, return transformed value
    if (transformed === null || typeof transformed !== 'object') {
      return transformed;
    }

    // Recursively process objects/arrays
    if (Array.isArray(transformed)) {
      const filtered: unknown[] = [];
      for (let i = 0; i < transformed.length; i++) {
        const processed = process(transformed[i], i, transformed);
        if (processed !== undefined) {
          filtered.push(processed);
        }
      }
      return filtered.length > 0 ? filtered : undefined;
    }

    const filtered: Record<string, unknown> = {};
    let hasProps = false;
    
    for (const k of Object.keys(transformed)) {
      const processed = process((transformed as Record<string, unknown>)[k], k, transformed);
      if (processed !== undefined) {
        filtered[k] = processed;
        hasProps = true;
      }
    }
    
    return hasProps ? filtered : undefined;
  }

  return process(input, '', null) as T | undefined;
}

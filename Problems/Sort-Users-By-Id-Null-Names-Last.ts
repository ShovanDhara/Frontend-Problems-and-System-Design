// Sort Users By ID with Null/Empty Names Last — Stable, Non-Mutating Sort

/**
 * Represents a user object with an ID and optional name.
 * Name can be null, undefined, or an empty string which should sort to the end.
 */
interface User {
  id: number;
  name: string | null | undefined;
}

/**
 * Checks if a name value should be considered "empty" for sorting purposes.
 * Empty names include null, undefined, and empty/whitespace-only strings.
 * 
 * @param name - The name value to check
 * @returns True if the name is considered empty
 */
function isEmptyName(name: string | null | undefined): boolean {
  // Check for null/undefined first, then check for empty or whitespace-only strings
  return name === null || name === undefined || name.trim() === '';
}

/**
 * Sorts users by numeric ID in ascending order while pushing users with
 * null/undefined/empty names to the end of the array.
 * 
 * This implementation is:
 * - Non-mutating: Returns a new array, original array is unchanged
 * - Stable: Preserves relative order of users with equal sort keys
 * - Null-safe: Handles all edge cases for name values
 * 
 * Algorithm:
 * 1. Users with valid names are sorted by ID (ascending)
 * 2. Users with empty names are placed at the end, also sorted by ID
 * 
 * Time Complexity: O(n log n) for the sort operation
 * Space Complexity: O(n) for the new array
 * 
 * @param users - Array of user objects to sort
 * @returns New sorted array with empty-name users at the end
 */
export function sortUsersByIdNullNamesLast(users: User[]): User[] {
  // Create a shallow copy to avoid mutating the original array
  return [...users].sort((a, b) => {
    const aNameEmpty = isEmptyName(a.name);
    const bNameEmpty = isEmptyName(b.name);

    // If both have empty names, sort by ID among themselves
    if (aNameEmpty && bNameEmpty) {
      return a.id - b.id;
    }

    // If only 'a' has empty name, it should come after 'b'
    if (aNameEmpty) {
      return 1;
    }

    // If only 'b' has empty name, it should come after 'a'
    if (bNameEmpty) {
      return -1;
    }

    // Both have valid names, sort by ID in ascending order
    return a.id - b.id;
  });
}

/**
 * Alternative implementation using partition-then-sort approach.
 * This can be more readable and explicitly shows the two-group logic.
 * 
 * @param users - Array of user objects to sort
 * @returns New sorted array with empty-name users at the end
 */
export function sortUsersByIdNullNamesLastPartition(users: User[]): User[] {
  // Partition users into two groups: valid names and empty names
  const validNameUsers: User[] = [];
  const emptyNameUsers: User[] = [];

  for (const user of users) {
    if (isEmptyName(user.name)) {
      emptyNameUsers.push(user);
    } else {
      validNameUsers.push(user);
    }
  }

  // Sort each group by ID independently
  const sortById = (a: User, b: User) => a.id - b.id;
  validNameUsers.sort(sortById);
  emptyNameUsers.sort(sortById);

  // Concatenate: valid names first, then empty names
  return [...validNameUsers, ...emptyNameUsers];
}

/**
 * Generic version that accepts a custom key extractor for sorting
 * and a custom predicate for determining which items go to the end.
 * 
 * @param items - Array of items to sort
 * @param getKey - Function to extract the numeric sort key from an item
 * @param shouldBeLast - Predicate function to determine if item should be at end
 * @returns New sorted array with matching items at the end
 */
export function sortWithTrailingItems<T>(
  items: T[],
  getKey: (item: T) => number,
  shouldBeLast: (item: T) => boolean
): T[] {
  return [...items].sort((a, b) => {
    const aLast = shouldBeLast(a);
    const bLast = shouldBeLast(b);

    // Both should be last - sort by key among themselves
    if (aLast && bLast) {
      return getKey(a) - getKey(b);
    }

    // Only 'a' should be last
    if (aLast) return 1;

    // Only 'b' should be last
    if (bLast) return -1;

    // Neither should be last - sort by key
    return getKey(a) - getKey(b);
  });
}

/**
 * Descending order variant - sorts by ID descending while still
 * pushing empty names to the end.
 * 
 * @param users - Array of user objects to sort
 * @returns New sorted array (ID descending) with empty-name users at the end
 */
export function sortUsersByIdDescNullNamesLast(users: User[]): User[] {
  return [...users].sort((a, b) => {
    const aNameEmpty = isEmptyName(a.name);
    const bNameEmpty = isEmptyName(b.name);

    if (aNameEmpty && bNameEmpty) {
      // Among empty names, also sort by ID descending for consistency
      return b.id - a.id;
    }

    if (aNameEmpty) return 1;
    if (bNameEmpty) return -1;

    // Sort by ID in descending order
    return b.id - a.id;
  });
}

// Merge Overlapping Time Intervals — With Insert, Conflict Detection, and Free Slots

/**
 * Represents a time interval with start and end times.
 * Convention: start is inclusive, end is exclusive (or both inclusive depending on use case).
 */
interface Interval {
  start: number;
  end: number;
}

/**
 * Merges all overlapping intervals in the given array.
 * Two intervals overlap if one starts before the other ends.
 * 
 * Algorithm:
 * 1. Sort intervals by start time
 * 2. Iterate through sorted intervals, merging overlapping ones
 * 
 * Time Complexity: O(n log n) due to sorting
 * Space Complexity: O(n) for the result array
 * 
 * @param intervals - Array of intervals to merge
 * @returns New array with overlapping intervals merged
 */
export function mergeIntervals(intervals: Interval[]): Interval[] {
  if (intervals.length === 0) {
    return [];
  }

  // Sort by start time (non-mutating sort on copy)
  const sorted = [...intervals].sort((a, b) => a.start - b.start);
  
  // Initialize result with first interval
  const merged: Interval[] = [{ ...sorted[0] }];

  for (let i = 1; i < sorted.length; i++) {
    const current = sorted[i];
    const lastMerged = merged[merged.length - 1];

    if (current.start <= lastMerged.end) {
      // Overlapping or adjacent - extend the last merged interval
      // Take the maximum end time to cover both intervals
      lastMerged.end = Math.max(lastMerged.end, current.end);
    } else {
      // No overlap - add as new interval
      merged.push({ ...current });
    }
  }

  return merged;
}

/**
 * Inserts a new interval into a sorted, non-overlapping list of intervals
 * and merges any resulting overlaps.
 * 
 * This is more efficient than adding and re-merging all intervals when
 * the existing list is already sorted and merged.
 * 
 * Time Complexity: O(n) single pass through the intervals
 * Space Complexity: O(n) for the result array
 * 
 * @param intervals - Sorted, non-overlapping intervals
 * @param newInterval - New interval to insert
 * @returns New merged array with the interval inserted
 */
export function insertInterval(intervals: Interval[], newInterval: Interval): Interval[] {
  const result: Interval[] = [];
  let i = 0;
  const n = intervals.length;

  // Add all intervals that end before the new interval starts (no overlap)
  while (i < n && intervals[i].end < newInterval.start) {
    result.push({ ...intervals[i] });
    i++;
  }

  // Merge all overlapping intervals with the new interval
  let mergedStart = newInterval.start;
  let mergedEnd = newInterval.end;

  while (i < n && intervals[i].start <= mergedEnd) {
    // Extend the merged interval to cover the overlapping interval
    mergedStart = Math.min(mergedStart, intervals[i].start);
    mergedEnd = Math.max(mergedEnd, intervals[i].end);
    i++;
  }

  // Add the merged interval
  result.push({ start: mergedStart, end: mergedEnd });

  // Add all remaining intervals that start after the merged interval ends
  while (i < n) {
    result.push({ ...intervals[i] });
    i++;
  }

  return result;
}

/**
 * Detects if a new interval conflicts (overlaps) with any existing intervals.
 * Useful for calendar/scheduling applications to check availability.
 * 
 * @param intervals - Existing intervals to check against
 * @param newInterval - New interval to check for conflicts
 * @returns True if there's a conflict, false if the slot is available
 */
export function hasConflict(intervals: Interval[], newInterval: Interval): boolean {
  for (const interval of intervals) {
    // Two intervals overlap if one starts before the other ends AND vice versa
    if (newInterval.start < interval.end && newInterval.end > interval.start) {
      return true;
    }
  }
  return false;
}

/**
 * Finds all intervals that conflict with a given interval.
 * Returns the conflicting intervals for display or resolution.
 * 
 * @param intervals - Existing intervals to check against
 * @param newInterval - New interval to find conflicts for
 * @returns Array of conflicting intervals
 */
export function findConflicts(intervals: Interval[], newInterval: Interval): Interval[] {
  return intervals.filter(interval => 
    newInterval.start < interval.end && newInterval.end > interval.start
  );
}

/**
 * Finds all free (unoccupied) slots within a given time range.
 * Useful for showing available times in a calendar application.
 * 
 * @param intervals - Existing booked intervals
 * @param rangeStart - Start of the time range to check
 * @param rangeEnd - End of the time range to check
 * @returns Array of free intervals within the range
 */
export function findFreeSlots(
  intervals: Interval[],
  rangeStart: number,
  rangeEnd: number
): Interval[] {
  if (rangeStart >= rangeEnd) {
    return [];
  }

  // First merge overlapping intervals to simplify logic
  const merged = mergeIntervals(intervals);
  
  // Filter to only intervals within our range and sort by start
  const relevantIntervals = merged
    .filter(interval => interval.end > rangeStart && interval.start < rangeEnd)
    .sort((a, b) => a.start - b.start);

  const freeSlots: Interval[] = [];
  let currentStart = rangeStart;

  for (const interval of relevantIntervals) {
    // Clamp interval to the range boundaries
    const intervalStart = Math.max(interval.start, rangeStart);
    const intervalEnd = Math.min(interval.end, rangeEnd);

    // If there's a gap before this interval, that's a free slot
    if (currentStart < intervalStart) {
      freeSlots.push({ start: currentStart, end: intervalStart });
    }

    // Move past this interval
    currentStart = Math.max(currentStart, intervalEnd);
  }

  // Check for free slot after the last interval
  if (currentStart < rangeEnd) {
    freeSlots.push({ start: currentStart, end: rangeEnd });
  }

  return freeSlots;
}

/**
 * Calculates the total duration covered by all intervals (after merging).
 * Accounts for overlaps so each time unit is counted only once.
 * 
 * @param intervals - Array of intervals
 * @returns Total duration covered
 */
export function totalCoveredDuration(intervals: Interval[]): number {
  const merged = mergeIntervals(intervals);
  return merged.reduce((total, interval) => total + (interval.end - interval.start), 0);
}

/**
 * Finds the intersection of two sorted interval lists.
 * Returns intervals that are covered by both lists.
 * 
 * Useful for finding common availability between two people's calendars.
 * 
 * @param intervalsA - First list of intervals
 * @param intervalsB - Second list of intervals
 * @returns Intersection intervals
 */
export function intervalIntersection(intervalsA: Interval[], intervalsB: Interval[]): Interval[] {
  const result: Interval[] = [];
  let i = 0;
  let j = 0;

  while (i < intervalsA.length && j < intervalsB.length) {
    const a = intervalsA[i];
    const b = intervalsB[j];

    // Find the overlap between a and b
    const overlapStart = Math.max(a.start, b.start);
    const overlapEnd = Math.min(a.end, b.end);

    if (overlapStart < overlapEnd) {
      // There is a valid intersection
      result.push({ start: overlapStart, end: overlapEnd });
    }

    // Move the pointer for the interval that ends first
    if (a.end < b.end) {
      i++;
    } else {
      j++;
    }
  }

  return result;
}

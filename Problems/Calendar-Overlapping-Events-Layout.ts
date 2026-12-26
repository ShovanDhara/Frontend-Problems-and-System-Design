// Calendar Overlapping Events Layout — Compute Column Index and Width Percentages for Overlapping Events

/**
 * Represents a calendar event with start and end times.
 * Times are in minutes from midnight for simplicity.
 */
interface CalendarEvent {
  id: string;
  start: number; // Minutes from midnight (e.g., 540 = 9:00 AM)
  end: number;
  title?: string;
}

/**
 * Represents a positioned event with layout information for rendering.
 */
interface PositionedEvent extends CalendarEvent {
  column: number;        // 0-indexed column position
  totalColumns: number;  // Total columns in this overlap group
  left: number;          // Left position as percentage (0-100)
  width: number;         // Width as percentage (0-100)
}

/**
 * Represents a group of overlapping events that must share horizontal space.
 */
interface OverlapGroup {
  events: CalendarEvent[];
  columns: CalendarEvent[][]; // Events organized into columns
}

/**
 * Checks if two events overlap in time.
 * Events overlap if one starts before the other ends.
 * 
 * @param a - First event
 * @param b - Second event
 * @returns True if the events overlap
 */
function eventsOverlap(a: CalendarEvent, b: CalendarEvent): boolean {
  return a.start < b.end && b.start < a.end;
}

/**
 * Groups overlapping events together.
 * Events that don't overlap with any event in a group form their own groups.
 * 
 * @param events - Array of calendar events
 * @returns Array of overlap groups
 */
function groupOverlappingEvents(events: CalendarEvent[]): OverlapGroup[] {
  if (events.length === 0) {
    return [];
  }
  
  // Sort events by start time, then by end time for consistent processing
  const sorted = [...events].sort((a, b) => {
    if (a.start !== b.start) {
      return a.start - b.start;
    }
    return a.end - b.end;
  });
  
  const groups: OverlapGroup[] = [];
  let currentGroup: CalendarEvent[] = [sorted[0]];
  let groupEnd = sorted[0].end;
  
  for (let i = 1; i < sorted.length; i++) {
    const event = sorted[i];
    
    // Check if this event overlaps with the current group
    if (event.start < groupEnd) {
      // Extends the current group
      currentGroup.push(event);
      groupEnd = Math.max(groupEnd, event.end);
    } else {
      // Start a new group - first finalize the current one
      groups.push({
        events: currentGroup,
        columns: []
      });
      
      currentGroup = [event];
      groupEnd = event.end;
    }
  }
  
  // Don't forget the last group
  groups.push({
    events: currentGroup,
    columns: []
  });
  
  return groups;
}

/**
 * Assigns columns to events within an overlap group.
 * Uses a greedy algorithm to minimize the number of columns.
 * 
 * @param group - Group of overlapping events
 * @returns Number of columns used
 */
function assignColumns(group: OverlapGroup): number {
  const { events } = group;
  
  // Sort by start time for greedy column assignment
  const sorted = [...events].sort((a, b) => a.start - b.start);
  
  // Track when each column becomes free (end time of last event in that column)
  const columnEndTimes: number[] = [];
  const eventColumns = new Map<string, number>();
  
  for (const event of sorted) {
    // Find the first column where this event fits (doesn't overlap)
    let assignedColumn = -1;
    
    for (let col = 0; col < columnEndTimes.length; col++) {
      if (columnEndTimes[col] <= event.start) {
        // This column is free - use it
        assignedColumn = col;
        break;
      }
    }
    
    if (assignedColumn === -1) {
      // Need a new column
      assignedColumn = columnEndTimes.length;
      columnEndTimes.push(event.end);
    } else {
      // Update the column's end time
      columnEndTimes[assignedColumn] = event.end;
    }
    
    eventColumns.set(event.id, assignedColumn);
  }
  
  // Organize events into column arrays
  const numColumns = columnEndTimes.length;
  group.columns = Array.from({ length: numColumns }, () => []);
  
  for (const event of events) {
    const col = eventColumns.get(event.id)!;
    group.columns[col].push(event);
  }
  
  return numColumns;
}

/**
 * Calculates layout positions for all calendar events.
 * Handles overlapping events by assigning them to columns and computing widths.
 * 
 * Algorithm:
 * 1. Group overlapping events together
 * 2. Assign columns within each group using greedy placement
 * 3. Calculate percentage-based positions for CSS rendering
 * 
 * @param events - Array of calendar events
 * @returns Array of positioned events with layout information
 */
export function layoutCalendarEvents(events: CalendarEvent[]): PositionedEvent[] {
  if (events.length === 0) {
    return [];
  }
  
  // Group overlapping events
  const groups = groupOverlappingEvents(events);
  
  // Process each group
  const positionedEvents: PositionedEvent[] = [];
  
  for (const group of groups) {
    const numColumns = assignColumns(group);
    const columnWidth = 100 / numColumns;
    
    // Create positioned events for each event in the group
    for (let col = 0; col < group.columns.length; col++) {
      for (const event of group.columns[col]) {
        positionedEvents.push({
          ...event,
          column: col,
          totalColumns: numColumns,
          left: col * columnWidth,
          width: columnWidth
        });
      }
    }
  }
  
  return positionedEvents;
}

/**
 * Advanced layout that maximizes event widths where possible.
 * Events expand to fill available space when adjacent columns are free.
 * 
 * @param events - Array of calendar events
 * @returns Array of positioned events with optimized widths
 */
export function layoutCalendarEventsExpanded(events: CalendarEvent[]): PositionedEvent[] {
  if (events.length === 0) {
    return [];
  }
  
  const groups = groupOverlappingEvents(events);
  const positionedEvents: PositionedEvent[] = [];
  
  for (const group of groups) {
    const numColumns = assignColumns(group);
    const columnWidth = 100 / numColumns;
    
    // Create a time-slot map to track which columns are occupied at each time
    const eventColumnMap = new Map<string, number>();
    for (let col = 0; col < group.columns.length; col++) {
      for (const event of group.columns[col]) {
        eventColumnMap.set(event.id, col);
      }
    }
    
    // For each event, try to expand its width
    for (const event of group.events) {
      const col = eventColumnMap.get(event.id)!;
      
      // Check how many consecutive columns to the right are free during this event's time
      let expandableCols = 1;
      for (let nextCol = col + 1; nextCol < numColumns; nextCol++) {
        const hasOverlap = group.columns[nextCol].some(other => 
          eventsOverlap(event, other)
        );
        if (hasOverlap) {
          break;
        }
        expandableCols++;
      }
      
      positionedEvents.push({
        ...event,
        column: col,
        totalColumns: numColumns,
        left: col * columnWidth,
        width: columnWidth * expandableCols
      });
    }
  }
  
  return positionedEvents;
}

/**
 * Formats time in minutes to a human-readable string.
 * 
 * @param minutes - Minutes from midnight
 * @returns Formatted time string (e.g., "9:30 AM")
 */
export function formatTime(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  const period = hours >= 12 ? 'PM' : 'AM';
  const displayHours = hours === 0 ? 12 : hours > 12 ? hours - 12 : hours;
  const displayMins = mins.toString().padStart(2, '0');
  return `${displayHours}:${displayMins} ${period}`;
}

/**
 * Calculates the top position and height for rendering an event.
 * Based on a day view with configurable start/end hours.
 * 
 * @param event - The event to position
 * @param dayStartMinutes - Start of the visible day (default: 0 = midnight)
 * @param dayEndMinutes - End of the visible day (default: 1440 = midnight)
 * @returns Object with top and height as percentages
 */
export function calculateVerticalPosition(
  event: CalendarEvent,
  dayStartMinutes: number = 0,
  dayEndMinutes: number = 1440
): { top: number; height: number } {
  const totalMinutes = dayEndMinutes - dayStartMinutes;
  
  const top = ((event.start - dayStartMinutes) / totalMinutes) * 100;
  const height = ((event.end - event.start) / totalMinutes) * 100;
  
  return { top, height };
}

/**
 * Finds all time conflicts in a list of events.
 * Returns pairs of conflicting event IDs.
 * 
 * @param events - Array of calendar events
 * @returns Array of [eventId1, eventId2] pairs that conflict
 */
export function findConflicts(events: CalendarEvent[]): Array<[string, string]> {
  const conflicts: Array<[string, string]> = [];
  
  for (let i = 0; i < events.length; i++) {
    for (let j = i + 1; j < events.length; j++) {
      if (eventsOverlap(events[i], events[j])) {
        conflicts.push([events[i].id, events[j].id]);
      }
    }
  }
  
  return conflicts;
}

/**
 * Gets the maximum number of concurrent events at any point in time.
 * Useful for determining the minimum column width needed.
 * 
 * @param events - Array of calendar events
 * @returns Maximum concurrent events
 */
export function getMaxConcurrency(events: CalendarEvent[]): number {
  if (events.length === 0) {
    return 0;
  }
  
  // Create timeline events (start = +1, end = -1)
  const timeline: Array<{ time: number; delta: number }> = [];
  
  for (const event of events) {
    timeline.push({ time: event.start, delta: 1 });
    timeline.push({ time: event.end, delta: -1 });
  }
  
  // Sort by time, with ends before starts at the same time
  // (so an event ending at 10:00 doesn't overlap with one starting at 10:00)
  timeline.sort((a, b) => {
    if (a.time !== b.time) {
      return a.time - b.time;
    }
    return a.delta - b.delta; // -1 (end) comes before +1 (start)
  });
  
  let current = 0;
  let max = 0;
  
  for (const point of timeline) {
    current += point.delta;
    max = Math.max(max, current);
  }
  
  return max;
}

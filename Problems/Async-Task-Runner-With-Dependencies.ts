// Async Task Runner with Dependencies — (Uber SDE-2) DAG execution, parallel independent tasks, cycle detection, failure handling

/**
 * Represents a task with its dependencies.
 */
interface TaskDefinition<T = unknown> {
  id: string;
  dependencies: string[];
  execute: () => Promise<T>;
}

/**
 * Task execution result.
 */
interface TaskResult<T = unknown> {
  id: string;
  success: boolean;
  value?: T;
  error?: Error;
  startTime: number;
  endTime: number;
}

/**
 * Options for the task runner.
 */
interface TaskRunnerOptions {
  /** Maximum concurrent tasks (default: Infinity) */
  concurrency?: number;
  /** Continue running tasks even if one fails (default: false) */
  continueOnError?: boolean;
  /** Callback when a task starts */
  onTaskStart?: (taskId: string) => void;
  /** Callback when a task completes */
  onTaskComplete?: (result: TaskResult) => void;
}

/**
 * Represents the dependency graph as an adjacency list.
 * Key is task ID, value is array of tasks that depend on it.
 */
type DependencyGraph = Map<string, string[]>;

/**
 * Detects cycles in the dependency graph using DFS.
 * Returns the cycle path if found, null otherwise.
 */
function detectCycle(
  taskDependencies: Map<string, string[]>
): string[] | null {
  const visited = new Set<string>();
  const recursionStack = new Set<string>();
  const path: string[] = [];

  function dfs(taskId: string): string[] | null {
    visited.add(taskId);
    recursionStack.add(taskId);
    path.push(taskId);

    const dependencies = taskDependencies.get(taskId) || [];
    for (const dep of dependencies) {
      if (!visited.has(dep)) {
        const cycle = dfs(dep);
        if (cycle) return cycle;
      } else if (recursionStack.has(dep)) {
        // Found a cycle - return path from dep to current
        const cycleStart = path.indexOf(dep);
        return [...path.slice(cycleStart), dep];
      }
    }

    path.pop();
    recursionStack.delete(taskId);
    return null;
  }

  for (const taskId of taskDependencies.keys()) {
    if (!visited.has(taskId)) {
      const cycle = dfs(taskId);
      if (cycle) return cycle;
    }
  }

  return null;
}

/**
 * Performs topological sort on tasks to determine execution order.
 * Returns tasks grouped by "levels" - tasks in the same level can run in parallel.
 */
function topologicalLevels(
  taskDependencies: Map<string, string[]>
): string[][] {
  // Count incoming edges (number of dependencies) for each task
  const inDegree = new Map<string, number>();
  const allTasks = new Set<string>();

  // Initialize
  for (const [taskId, deps] of taskDependencies) {
    allTasks.add(taskId);
    deps.forEach(dep => allTasks.add(dep));
  }

  for (const taskId of allTasks) {
    const deps = taskDependencies.get(taskId) || [];
    inDegree.set(taskId, deps.length);
  }

  // Find all tasks with no dependencies (in-degree 0)
  const levels: string[][] = [];
  const remaining = new Set(allTasks);

  while (remaining.size > 0) {
    // Find tasks with no remaining dependencies
    const currentLevel: string[] = [];
    
    for (const taskId of remaining) {
      if ((inDegree.get(taskId) || 0) === 0) {
        currentLevel.push(taskId);
      }
    }

    if (currentLevel.length === 0) {
      // No tasks with 0 in-degree means there's a cycle
      throw new Error('Cycle detected in task dependencies');
    }

    // Remove these tasks and update in-degrees
    for (const taskId of currentLevel) {
      remaining.delete(taskId);
      
      // For each task that depends on this one, decrement its in-degree
      for (const [otherId, deps] of taskDependencies) {
        if (remaining.has(otherId) && deps.includes(taskId)) {
          inDegree.set(otherId, (inDegree.get(otherId) || 0) - 1);
        }
      }
    }

    levels.push(currentLevel);
  }

  return levels;
}

/**
 * Executes tasks respecting their dependency graph.
 * Runs independent tasks in parallel for efficiency.
 * 
 * @param tasks - Object mapping task ID to dependencies array
 * @param executors - Object mapping task ID to async executor function
 * @param options - Configuration options
 * @returns Promise resolving to map of task results
 */
export async function runTasksWithDependencies<T = unknown>(
  tasks: Record<string, string[]>,
  executors: Record<string, () => Promise<T>>,
  options: TaskRunnerOptions = {}
): Promise<Map<string, TaskResult<T>>> {
  const {
    concurrency = Infinity,
    continueOnError = false,
    onTaskStart,
    onTaskComplete
  } = options;

  // Convert to Map for easier handling
  const taskDependencies = new Map(Object.entries(tasks));
  
  // Validate that all dependencies exist
  for (const [taskId, deps] of taskDependencies) {
    for (const dep of deps) {
      if (!taskDependencies.has(dep) && !executors[dep]) {
        throw new Error(`Task '${taskId}' depends on unknown task '${dep}'`);
      }
    }
  }

  // Check for cycles
  const cycle = detectCycle(taskDependencies);
  if (cycle) {
    throw new Error(`Circular dependency detected: ${cycle.join(' -> ')}`);
  }

  // Results storage
  const results = new Map<string, TaskResult<T>>();
  const completedTasks = new Set<string>();
  const failedTasks = new Set<string>();

  // Get tasks grouped by execution level
  const levels = topologicalLevels(taskDependencies);

  // Execute level by level
  for (const level of levels) {
    // Filter tasks that can actually run (all deps completed successfully)
    const runnableTasks = level.filter(taskId => {
      const deps = taskDependencies.get(taskId) || [];
      return deps.every(dep => completedTasks.has(dep));
    });

    // Skip tasks whose dependencies failed
    const skippedTasks = level.filter(taskId => {
      const deps = taskDependencies.get(taskId) || [];
      return deps.some(dep => failedTasks.has(dep));
    });

    for (const taskId of skippedTasks) {
      const result: TaskResult<T> = {
        id: taskId,
        success: false,
        error: new Error('Skipped due to failed dependency'),
        startTime: Date.now(),
        endTime: Date.now()
      };
      results.set(taskId, result);
      failedTasks.add(taskId);
    }

    // Execute runnable tasks with concurrency limit
    const executing: Promise<void>[] = [];
    
    for (const taskId of runnableTasks) {
      const executor = executors[taskId];
      if (!executor) {
        // No executor - treat as already complete
        completedTasks.add(taskId);
        continue;
      }

      const taskPromise = (async () => {
        const startTime = Date.now();
        onTaskStart?.(taskId);

        try {
          const value = await executor();
          const result: TaskResult<T> = {
            id: taskId,
            success: true,
            value,
            startTime,
            endTime: Date.now()
          };
          results.set(taskId, result);
          completedTasks.add(taskId);
          onTaskComplete?.(result);
        } catch (error) {
          const result: TaskResult<T> = {
            id: taskId,
            success: false,
            error: error instanceof Error ? error : new Error(String(error)),
            startTime,
            endTime: Date.now()
          };
          results.set(taskId, result);
          failedTasks.add(taskId);
          onTaskComplete?.(result);

          if (!continueOnError) {
            throw error;
          }
        }
      })();

      executing.push(taskPromise);

      // If we've hit concurrency limit, wait for one to complete
      if (executing.length >= concurrency) {
        await Promise.race(executing);
      }
    }

    // Wait for all tasks in this level to complete
    if (continueOnError) {
      await Promise.allSettled(executing);
    } else {
      await Promise.all(executing);
    }
  }

  return results;
}

/**
 * Simplified API using TaskDefinition objects.
 */
export async function runTasks<T = unknown>(
  taskDefinitions: TaskDefinition<T>[],
  options: TaskRunnerOptions = {}
): Promise<Map<string, TaskResult<T>>> {
  const tasks: Record<string, string[]> = {};
  const executors: Record<string, () => Promise<T>> = {};

  for (const def of taskDefinitions) {
    tasks[def.id] = def.dependencies;
    executors[def.id] = def.execute;
  }

  return runTasksWithDependencies(tasks, executors, options);
}

/**
 * Utility to validate a dependency graph without running tasks.
 */
export function validateDependencyGraph(
  tasks: Record<string, string[]>
): { valid: boolean; error?: string; cycle?: string[] } {
  const taskDependencies = new Map(Object.entries(tasks));

  // Check for missing dependencies
  for (const [taskId, deps] of taskDependencies) {
    for (const dep of deps) {
      if (!taskDependencies.has(dep)) {
        return {
          valid: false,
          error: `Task '${taskId}' depends on unknown task '${dep}'`
        };
      }
    }
  }

  // Check for cycles
  const cycle = detectCycle(taskDependencies);
  if (cycle) {
    return {
      valid: false,
      error: `Circular dependency detected: ${cycle.join(' -> ')}`,
      cycle
    };
  }

  return { valid: true };
}

/**
 * Visualizes the dependency graph as a string (for debugging).
 */
export function visualizeDependencyGraph(
  tasks: Record<string, string[]>
): string {
  const lines: string[] = ['Dependency Graph:'];
  const taskDependencies = new Map(Object.entries(tasks));
  
  try {
    const levels = topologicalLevels(taskDependencies);
    
    levels.forEach((level, index) => {
      lines.push(`Level ${index}: ${level.join(', ')}`);
    });
    
    lines.push('\nDependencies:');
    for (const [taskId, deps] of taskDependencies) {
      if (deps.length > 0) {
        lines.push(`  ${taskId} <- [${deps.join(', ')}]`);
      } else {
        lines.push(`  ${taskId} (no dependencies)`);
      }
    }
  } catch {
    lines.push('Error: Could not visualize graph (may contain cycles)');
  }
  
  return lines.join('\n');
}

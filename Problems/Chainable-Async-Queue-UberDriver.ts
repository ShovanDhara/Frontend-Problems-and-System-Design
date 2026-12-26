// Chainable Async Queue UberDriver — (Uber) Fluent UberDriver with pick/drive/drop/rest, coffeeBreak priority, rider priority

/**
 * Represents a task in the driver's queue.
 */
interface DriverTask {
  type: 'pick' | 'drive' | 'drop' | 'rest' | 'coffeeBreak';
  details: string;
  duration: number; // milliseconds
  priority?: number; // Higher = more urgent
}

/**
 * Simulates async work with a delay.
 */
function delay(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * UberDriver class with chainable async methods.
 * 
 * Features:
 * - Fluent API: driver.pick('Alice').drive('Downtown').drop()
 * - Sequential execution of queued tasks
 * - coffeeBreak() always executes first (highest priority)
 * - Rider priority ordering for pickups
 */
export class UberDriver {
  private name: string;
  private taskQueue: DriverTask[] = [];
  private isProcessing: boolean = false;
  private processingPromise: Promise<void> | null = null;
  
  constructor(name: string) {
    this.name = name;
  }
  
  /**
   * Picks up a rider. Returns this for chaining.
   * @param riderName - Name of the rider to pick up
   * @param priority - Optional priority (higher = picked up sooner among pending pickups)
   */
  pick(riderName: string, priority: number = 0): this {
    this.taskQueue.push({
      type: 'pick',
      details: riderName,
      duration: 1000,
      priority
    });
    this.startProcessing();
    return this;
  }
  
  /**
   * Drives to a destination. Returns this for chaining.
   * @param destination - Where to drive
   * @param duration - Drive duration in ms (default: 2000)
   */
  drive(destination: string, duration: number = 2000): this {
    this.taskQueue.push({
      type: 'drive',
      details: destination,
      duration
    });
    this.startProcessing();
    return this;
  }
  
  /**
   * Drops off the current rider. Returns this for chaining.
   */
  drop(): this {
    this.taskQueue.push({
      type: 'drop',
      details: '',
      duration: 500
    });
    this.startProcessing();
    return this;
  }
  
  /**
   * Takes a rest break. Returns this for chaining.
   * @param duration - Rest duration in ms (default: 1500)
   */
  rest(duration: number = 1500): this {
    this.taskQueue.push({
      type: 'rest',
      details: '',
      duration
    });
    this.startProcessing();
    return this;
  }
  
  /**
   * Takes a coffee break - always executes before other pending tasks.
   * This demonstrates priority queue behavior.
   */
  coffeeBreak(): this {
    // Coffee break has highest priority - insert at front of queue
    // but after any other coffee breaks already there
    const coffeeTask: DriverTask = {
      type: 'coffeeBreak',
      details: 'Coffee time!',
      duration: 1000
    };
    
    // Find the last coffee break in queue and insert after it
    let insertIndex = 0;
    for (let i = 0; i < this.taskQueue.length; i++) {
      if (this.taskQueue[i].type === 'coffeeBreak') {
        insertIndex = i + 1;
      } else {
        break;
      }
    }
    
    this.taskQueue.splice(insertIndex, 0, coffeeTask);
    this.startProcessing();
    return this;
  }
  
  /**
   * Starts processing the task queue if not already processing.
   */
  private startProcessing(): void {
    if (this.isProcessing) {
      return;
    }
    
    this.isProcessing = true;
    this.processingPromise = this.processQueue();
  }
  
  /**
   * Processes tasks from the queue sequentially.
   */
  private async processQueue(): Promise<void> {
    while (this.taskQueue.length > 0) {
      // Sort queue by priority before each task
      // Coffee breaks stay at front, then sort by priority
      this.sortQueueByPriority();
      
      const task = this.taskQueue.shift()!;
      await this.executeTask(task);
    }
    
    this.isProcessing = false;
    this.processingPromise = null;
  }
  
  /**
   * Sorts the queue to ensure proper priority ordering.
   * Coffee breaks first, then high-priority riders.
   */
  private sortQueueByPriority(): void {
    // Stable sort: coffee breaks first, then by priority (descending), then by original order
    this.taskQueue.sort((a, b) => {
      // Coffee breaks always first
      if (a.type === 'coffeeBreak' && b.type !== 'coffeeBreak') return -1;
      if (b.type === 'coffeeBreak' && a.type !== 'coffeeBreak') return 1;
      
      // For pick tasks, sort by priority
      if (a.type === 'pick' && b.type === 'pick') {
        return (b.priority || 0) - (a.priority || 0);
      }
      
      // Otherwise maintain order
      return 0;
    });
  }
  
  /**
   * Executes a single task.
   */
  private async executeTask(task: DriverTask): Promise<void> {
    const timestamp = new Date().toLocaleTimeString();
    
    switch (task.type) {
      case 'pick':
        console.log(`[${timestamp}] ${this.name}: Picking up ${task.details}...`);
        await delay(task.duration);
        console.log(`[${timestamp}] ${this.name}: ${task.details} is in the car!`);
        break;
        
      case 'drive':
        console.log(`[${timestamp}] ${this.name}: Driving to ${task.details}...`);
        await delay(task.duration);
        console.log(`[${timestamp}] ${this.name}: Arrived at ${task.details}!`);
        break;
        
      case 'drop':
        console.log(`[${timestamp}] ${this.name}: Dropping off rider...`);
        await delay(task.duration);
        console.log(`[${timestamp}] ${this.name}: Rider dropped off!`);
        break;
        
      case 'rest':
        console.log(`[${timestamp}] ${this.name}: Taking a rest...`);
        await delay(task.duration);
        console.log(`[${timestamp}] ${this.name}: Feeling refreshed!`);
        break;
        
      case 'coffeeBreak':
        console.log(`[${timestamp}] ${this.name}: ☕ Coffee break!`);
        await delay(task.duration);
        console.log(`[${timestamp}] ${this.name}: ☕ Caffeine boost activated!`);
        break;
    }
  }
  
  /**
   * Returns a promise that resolves when all current tasks are complete.
   */
  async done(): Promise<void> {
    if (this.processingPromise) {
      await this.processingPromise;
    }
  }
  
  /**
   * Clears all pending tasks.
   */
  clearQueue(): this {
    this.taskQueue = [];
    return this;
  }
  
  /**
   * Returns the number of pending tasks.
   */
  get pendingTasks(): number {
    return this.taskQueue.length;
  }
}

/**
 * Alternative implementation using a more flexible task scheduler.
 * Allows custom task types and execution strategies.
 */
export class FlexibleDriver {
  private name: string;
  private queue: Array<{ task: () => Promise<void>; priority: number }> = [];
  private running: boolean = false;
  
  constructor(name: string) {
    this.name = name;
  }
  
  /**
   * Adds a task to the queue with a priority.
   */
  addTask(task: () => Promise<void>, priority: number = 0): this {
    this.queue.push({ task, priority });
    this.queue.sort((a, b) => b.priority - a.priority);
    this.run();
    return this;
  }
  
  /**
   * Runs the queue processor.
   */
  private async run(): Promise<void> {
    if (this.running) return;
    this.running = true;
    
    while (this.queue.length > 0) {
      const { task } = this.queue.shift()!;
      await task();
    }
    
    this.running = false;
  }
  
  /**
   * Convenience methods that wrap addTask.
   */
  pick(rider: string): this {
    return this.addTask(async () => {
      console.log(`${this.name}: Picking up ${rider}`);
      await delay(1000);
    }, 0);
  }
  
  drive(destination: string): this {
    return this.addTask(async () => {
      console.log(`${this.name}: Driving to ${destination}`);
      await delay(2000);
    }, 0);
  }
  
  drop(): this {
    return this.addTask(async () => {
      console.log(`${this.name}: Dropping off rider`);
      await delay(500);
    }, 0);
  }
  
  coffeeBreak(): this {
    return this.addTask(async () => {
      console.log(`${this.name}: ☕ Coffee break!`);
      await delay(1000);
    }, 100); // High priority
  }
}

/**
 * Creates a chainable async queue builder.
 * Generic implementation that can be used for any sequential async operations.
 */
export function createAsyncChain<T>(context: T) {
  const queue: Array<() => Promise<void>> = [];
  let processing = false;
  
  async function process() {
    if (processing) return;
    processing = true;
    
    while (queue.length > 0) {
      const task = queue.shift()!;
      await task();
    }
    
    processing = false;
  }
  
  return {
    add(task: () => Promise<void>) {
      queue.push(task);
      process();
      return this;
    },
    addPriority(task: () => Promise<void>) {
      queue.unshift(task);
      process();
      return this;
    },
    async wait() {
      while (queue.length > 0 || processing) {
        await delay(10);
      }
    },
    getContext: () => context
  };
}

// Problem: Task queue
// Run async tasks, but keep at most `limit` running at once.
//
// Example:
//   const queue = new TaskQueue(2);
//   queue.add(() => fetch('/a'));

class TaskQueue {
  constructor(limit) {
    this.limit = limit;
    this.running = 0;
    this.queue = [];
  }

  add(task) {
    return new Promise((resolve, reject) => {
      this.queue.push({ task, resolve, reject });
      this.runNext();
    });
  }

  runNext() {
    while (this.running < this.limit && this.queue.length > 0) {
      const { task, resolve, reject } = this.queue.shift();
      this.running++;
      void Promise.resolve()
        .then(task)
        .then(resolve, reject)
        .finally(() => {
          this.running--;
          this.runNext();
        });
    }
  }
}

function wait(label, ms) {
  return () =>
    new Promise((resolve) => {
      console.log('start', label);
      setTimeout(() => {
        console.log('end', label);
        resolve(label);
      }, ms);
    });
}

const queue = new TaskQueue(2);
await Promise.all([queue.add(wait('a', 30)), queue.add(wait('b', 30)), queue.add(wait('c', 30))]);

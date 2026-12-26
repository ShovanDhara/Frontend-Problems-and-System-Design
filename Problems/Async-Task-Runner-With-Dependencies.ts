// Problem: Task runner with dependencies
// Run tasks in parallel when they do not depend on each other.
// A task waits until its dependencies finish.
//
// Example:
//   A and B can run together
//   C waits for A and B

async function runTasks(tasks) {
  const done = new Map();

  async function run(id) {
    if (done.has(id)) return done.get(id);

    const task = tasks[id];
    await Promise.all(task.deps.map(run));
    console.log('run', id);
    const result = task.run();
    done.set(id, result);
    return result;
  }

  await Promise.all(Object.keys(tasks).map(run));
}

await runTasks({
  A: { deps: [], run: () => 'A' },
  B: { deps: [], run: () => 'B' },
  C: { deps: ['A', 'B'], run: () => 'C' },
});

// Problem: Custom setTimeout
// Recreate setTimeout / clearTimeout, plus clearAllTimeouts().
//
// Example:
//   const id = customSetTimeout(() => console.log('hi'), 50);
//   customClearTimeout(id);

const timers = new Map();
let nextId = 1;

function customSetTimeout(callback, delay) {
  const id = nextId++;
  const nativeId = setTimeout(() => {
    callback();
    timers.delete(id);
  }, delay);
  timers.set(id, nativeId);
  return id;
}

function customClearTimeout(id) {
  const nativeId = timers.get(id);
  if (nativeId === undefined) return;
  clearTimeout(nativeId);
  timers.delete(id);
}

function clearAllTimeouts() {
  for (const nativeId of timers.values()) clearTimeout(nativeId);
  timers.clear();
}

customSetTimeout(() => console.log('kept'), 20);
const cancelled = customSetTimeout(() => console.log('should not run'), 20);
customClearTimeout(cancelled);

await new Promise((resolve) => setTimeout(resolve, 40));
clearAllTimeouts();
console.log('pending', timers.size);

// Problem: Async batcher
// Collect items and flush when the batch is full, or after a timeout.
//
// Example:
//   batcher.push(1); batcher.push(2);
//   after maxSize or maxWait, process the batch

function createBatcher({ maxSize, maxWait, processBatch }) {
  let items = [];
  let timer;

  function flush() {
    if (items.length === 0) return;
    const batch = items;
    items = [];
    clearTimeout(timer);
    processBatch(batch);
  }

  return {
    push(item) {
      items.push(item);
      if (items.length >= maxSize) flush();
      else {
        clearTimeout(timer);
        timer = setTimeout(flush, maxWait);
      }
    },
    flush,
  };
}

const batcher = createBatcher({
  maxSize: 3,
  maxWait: 40,
  processBatch: (batch) => console.log('batch', batch),
});

batcher.push(1);
batcher.push(2);
batcher.push(3); // flushes because size is 3
batcher.push(4);
await new Promise((resolve) => setTimeout(resolve, 60)); // flushes by timeout

// Problem: mapAsyncLimit
// Like Promise.all, but run at most `limit` promises at a time.
// Keep results in the original order.
//
// Example:
//   await mapAsyncLimit([1, 2, 3], fetchItem, 2)

async function mapAsyncLimit(items, mapper, limit) {
  const results = Array.from({ length: items.length });
  let nextIndex = 0;

  async function worker() {
    while (nextIndex < items.length) {
      const index = nextIndex++;
      results[index] = await mapper(items[index], index);
    }
  }

  const workers = Array.from({ length: Math.min(limit, items.length) }, worker);
  await Promise.all(workers);
  return results;
}

const results = await mapAsyncLimit(
  [1, 2, 3, 4],
  async (n) => {
    console.log('work', n);
    return n * 2;
  },
  2,
);

console.log(results);

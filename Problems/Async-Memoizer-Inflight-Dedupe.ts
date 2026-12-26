// Problem: Async memoize
// Cache async results. If the same call is already running, reuse that promise.
//
// Example:
//   const load = memoizeAsync(fetchUser);
//   load(1); load(1); // fetchUser runs once

function memoizeAsync(fn) {
  const cache = new Map();

  return function (...args) {
    const key = JSON.stringify(args);
    if (cache.has(key)) {
      console.log('reuse', key);
      return cache.get(key);
    }

    const promise = fn(...args);
    cache.set(key, promise);
    return promise;
  };
}

const loadUser = memoizeAsync(async (id) => {
  console.log('fetch', id);
  return { id, name: 'Ada' };
});

console.log(await loadUser(1));
console.log(await loadUser(1));

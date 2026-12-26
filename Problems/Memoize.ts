// Problem: Memoize
// Cache a function's result for the same arguments.
//
// Example:
//   const add = memoize((a, b) => a + b);
//   add(1, 2); // computes
//   add(1, 2); // returns cached 3

function memoize(fn) {
  const cache = new Map();

  return function (...args) {
    const key = JSON.stringify(args);
    if (cache.has(key)) {
      console.log('cache hit', key);
      return cache.get(key);
    }
    const result = fn.apply(this, args);
    cache.set(key, result);
    return result;
  };
}

const add = memoize((a, b) => a + b);
console.log(add(1, 2));
console.log(add(1, 2));
console.log(add(2, 3));

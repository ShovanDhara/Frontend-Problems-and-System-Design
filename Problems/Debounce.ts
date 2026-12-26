// Problem: Debounce
// Wait until calls stop, then run the function once.
//
// Example:
//   const log = debounce((msg) => console.log(msg), 100);
//   log('a');
//   log('b');
//   // after 100ms → b

function debounce(fn, wait) {
  let timer;

  return function (...args) {
    clearTimeout(timer);
    timer = setTimeout(() => fn.apply(this, args), wait);
  };
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

const log = debounce((msg) => console.log('debounced:', msg), 100);

log('a');
log('b');
await sleep(150);
log('c');
await sleep(150);

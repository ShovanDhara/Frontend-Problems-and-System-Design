// Problem: Once
// Wrap a function so it runs only the first time.
// Later calls return the first result.
//
// Example:
//   const init = once(() => console.log('setup'));
//   init();
//   init();
//   // setup prints once

function once(fn) {
  let called = false;
  let result;

  return function (...args) {
    if (!called) {
      called = true;
      result = fn.apply(this, args);
    }
    return result;
  };
}

const setup = once((name) => {
  console.log('setup', name);
  return 'done';
});

console.log(setup('app'));
console.log(setup('app'));

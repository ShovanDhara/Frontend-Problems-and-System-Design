// Problem: Microtask vs macrotask
// Promises run before setTimeout.
//
// Expected order:
//   1. sync
//   2. promise
//   3. timeout

console.log('1. sync');

void Promise.resolve().then(() => {
  console.log('2. promise');
});

await new Promise((resolve) => {
  setTimeout(() => {
    console.log('3. timeout');
    resolve();
  }, 0);
});

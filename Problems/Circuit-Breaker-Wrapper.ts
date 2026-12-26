// Problem: Circuit breaker
// After too many failures, stop calling the function for a while.
// Then allow one trial call. If it works, start calling again.
//
// States: closed → open → half-open → closed

function createCircuitBreaker(fn, { failLimit = 2, cooldown = 50 } = {}) {
  let failures = 0;
  let openedAt = 0;
  let state = 'closed';

  return async function (...args) {
    if (state === 'open') {
      if (Date.now() - openedAt < cooldown) throw new Error('circuit open');
      state = 'half-open';
    }

    try {
      const result = await fn(...args);
      failures = 0;
      state = 'closed';
      return result;
    } catch (error) {
      failures++;
      if (failures >= failLimit) {
        state = 'open';
        openedAt = Date.now();
      }
      throw error;
    }
  };
}

let shouldFail = true;
const callApi = createCircuitBreaker(async () => {
  if (shouldFail) throw new Error('fail');
  return 'ok';
});

for (const step of [1, 2, 3]) {
  try {
    console.log(step, await callApi());
  } catch (error) {
    console.log(step, error.message);
  }
}

await new Promise((resolve) => setTimeout(resolve, 60));
shouldFail = false;
console.log('retry', await callApi());

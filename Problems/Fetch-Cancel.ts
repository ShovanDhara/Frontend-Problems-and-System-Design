// Problem: Cancellable fetch
// Return the request promise and a cancel() function.
//
// Example:
//   const req = cancellableFetch('/api');
//   req.cancel();

function cancellableFetch(url) {
  const controller = new AbortController();
  const promise = fetch(url, { signal: controller.signal });
  return {
    promise,
    cancel: () => controller.abort(),
  };
}

const request = cancellableFetch('https://httpbin.org/delay/2');
request.cancel();

try {
  await request.promise;
  console.log('finished');
} catch (error) {
  console.log('cancelled', error.name);
}

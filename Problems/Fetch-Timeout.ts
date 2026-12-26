// Problem: Fetch with timeout
// Abort the request if it takes longer than `timeout` ms.
//
// Example:
//   await fetchWithTimeout('/api', 1000)

async function fetchWithTimeout(url, timeout) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeout);

  try {
    return await fetch(url, { signal: controller.signal });
  } catch (error) {
    if (error.name === 'AbortError') {
      throw new Error(`Timed out after ${timeout}ms`);
    }
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

try {
  const response = await fetchWithTimeout('https://httpbin.org/delay/0', 2000);
  console.log('status', response.status);
} catch (error) {
  console.log(error.message);
}

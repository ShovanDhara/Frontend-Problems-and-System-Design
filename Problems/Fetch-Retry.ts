// Problem: Fetch with retry
// If a request fails, wait and try again, up to `retries` times.
//
// Example:
//   await fetchWithRetry('/api', 3)

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchWithRetry(url, retries = 3) {
  let lastError;

  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const response = await fetch(url);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return response;
    } catch (error) {
      lastError = error;
      if (attempt < retries) {
        console.log('retry', attempt + 1);
        await sleep(50 * 2 ** attempt);
      }
    }
  }

  throw lastError;
}

try {
  const response = await fetchWithRetry('https://httpbin.org/status/200', 2);
  console.log('status', response.status);
} catch (error) {
  console.log('failed', error.message);
}

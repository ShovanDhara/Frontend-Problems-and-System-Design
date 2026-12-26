// Problem: Yield to main
// Pause a long loop so the browser can paint and handle clicks.
//
// Example:
//   for each chunk of work:
//     do a bit of work
//     await yieldToMain()

function yieldToMain() {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

async function processItems(items) {
  for (let i = 0; i < items.length; i++) {
    console.log('processed', items[i]);
    if ((i + 1) % 2 === 0) {
      await yieldToMain();
    }
  }
}

await processItems(['a', 'b', 'c', 'd']);
console.log('done');

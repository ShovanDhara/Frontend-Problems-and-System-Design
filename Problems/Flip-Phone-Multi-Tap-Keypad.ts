// Problem: Flip phone keypad
// Old phones cycle letters on the same key: 2 → a, 22 → b, 222 → c.
// A pause starts the next letter.
//
// Example:
//   taps: 2, 2, pause, 2 → "ba"

const KEYS = {
  2: 'abc',
  3: 'def',
  4: 'ghi',
  5: 'jkl',
  6: 'mno',
  7: 'pqrs',
  8: 'tuv',
  9: 'wxyz',
};

function typeMessage(taps) {
  let text = '';
  let lastKey = null;
  let count = 0;

  for (const tap of taps) {
    if (tap === 'pause') {
      lastKey = null;
      count = 0;
      continue;
    }

    if (tap === lastKey) {
      count++;
      text = text.slice(0, -1);
    } else {
      lastKey = tap;
      count = 0;
    }

    const letters = KEYS[tap];
    text += letters[count % letters.length];
  }

  return text;
}

console.log(typeMessage(['2', '2', 'pause', '2'])); // ba
console.log(typeMessage(['4', '4', '4'])); // i

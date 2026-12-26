// Problem: Compose and pipe
// combine functions into one.
//
// compose(f, g)(x) = f(g(x))   right to left
// pipe(f, g)(x)    = g(f(x))   left to right

function compose(...fns) {
  return (value) => fns.reduceRight((acc, fn) => fn(acc), value);
}

function pipe(...fns) {
  return (value) => fns.reduce((acc, fn) => fn(acc), value);
}

const double = (n) => n * 2;
const addOne = (n) => n + 1;

console.log(compose(addOne, double)(3)); // 7
console.log(pipe(double, addOne)(3)); // 7

// Problem: JSON.stringify
// Convert a value to a JSON string without using JSON.stringify.
//
// Example:
//   stringify({ a: 1, b: [true, null] }) → '{"a":1,"b":[true,null]}'

function stringify(value) {
  if (value === null) return 'null';
  if (typeof value === 'string') return `"${value}"`;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  if (Array.isArray(value)) return `[${value.map(stringify).join(',')}]`;

  const entries = Object.entries(value).map(([key, nested]) => `"${key}":${stringify(nested)}`);
  return `{${entries.join(',')}}`;
}

console.log(stringify({ a: 1, b: [true, null, 'hi'] }));

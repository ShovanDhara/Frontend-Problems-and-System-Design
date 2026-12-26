// Problem: getElementsByStyle
// Find elements whose computed style matches the given properties.
//
// Example:
//   getByStyle(root, { color: 'rgb(255, 0, 0)' })

function getByStyle(root, styles) {
  const found = [];

  function walk(node) {
    const computed = getComputedStyle(node);
    const matches = Object.entries(styles).every(([prop, value]) => computed[prop] === value);
    if (matches) found.push(node);
    for (const child of node.children) walk(child);
  }

  walk(root);
  return found;
}

const root = document.createElement('div');
root.innerHTML = '<p style="color: rgb(255, 0, 0)">red</p><p>plain</p>';
document.body.appendChild(root);

console.log(getByStyle(root, { color: 'rgb(255, 0, 0)' }).map((el) => el.textContent));
root.remove();

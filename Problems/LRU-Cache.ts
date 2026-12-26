// Problem: LRU Cache
// Keep at most `maxSize` items. When full, drop the least recently used item.
// get() and set() both mark an item as recently used.
//
// Example:
//   const cache = new LRUCache(2);
//   cache.set('a', 1);
//   cache.set('b', 2);
//   cache.get('a');
//   cache.set('c', 3); // drops 'b'

class LRUCache {
  constructor(maxSize) {
    this.maxSize = maxSize;
    this.map = new Map();
  }

  get(key) {
    if (!this.map.has(key)) return undefined;
    const value = this.map.get(key);
    this.map.delete(key);
    this.map.set(key, value);
    return value;
  }

  set(key, value) {
    if (this.map.has(key)) this.map.delete(key);
    this.map.set(key, value);
    if (this.map.size > this.maxSize) {
      const oldest = this.map.keys().next().value;
      this.map.delete(oldest);
    }
  }
}

const cache = new LRUCache(2);
cache.set('a', 1);
cache.set('b', 2);
console.log(cache.get('a')); // 1
cache.set('c', 3);
console.log(cache.get('b')); // undefined
console.log(cache.get('c')); // 3

// JSON.stringify From Scratch — (Amazon) Primitives, arrays, nested objects, undefined/functions, Date/toJSON, circular detection

/**
 * Custom implementation of JSON.stringify that handles:
 * - Primitives (string, number, boolean, null)
 * - Arrays (including nested)
 * - Objects (including nested)
 * - undefined and functions (omitted in objects, become null in arrays)
 * - Date objects (via toJSON())
 * - Objects with custom toJSON methods
 * - Circular reference detection
 * - Optional replacer function
 * - Optional space formatting
 */
export function jsonStringify(
  value: unknown,
  replacer?: ((key: string, value: unknown) => unknown) | null,
  space?: number | string
): string | undefined {
  // Track seen objects for circular reference detection
  const seen = new WeakSet<object>();
  
  // Determine indentation
  let indent = '';
  if (typeof space === 'number') {
    indent = ' '.repeat(Math.min(10, Math.max(0, space)));
  } else if (typeof space === 'string') {
    indent = space.slice(0, 10);
  }

  /**
   * Main stringify function that recursively processes values.
   */
  function stringify(val: unknown, currentIndent: string, key: string): string | undefined {
    // Apply replacer if provided
    if (replacer) {
      val = replacer(key, val);
    }

    // Handle toJSON method (like Date.prototype.toJSON)
    if (val !== null && typeof val === 'object' && 'toJSON' in val && typeof val.toJSON === 'function') {
      val = val.toJSON(key);
    }

    // Handle primitives
    if (val === null) {
      return 'null';
    }

    if (val === undefined) {
      return undefined; // undefined is not valid JSON
    }

    if (typeof val === 'boolean') {
      return val ? 'true' : 'false';
    }

    if (typeof val === 'number') {
      // Handle special number cases
      if (Number.isNaN(val) || !Number.isFinite(val)) {
        return 'null';
      }
      return String(val);
    }

    if (typeof val === 'string') {
      return stringifyString(val);
    }

    if (typeof val === 'bigint') {
      throw new TypeError('BigInt value can\'t be serialized in JSON');
    }

    if (typeof val === 'function' || typeof val === 'symbol') {
      return undefined; // Functions and symbols are not valid JSON
    }

    // Handle objects and arrays
    if (typeof val === 'object') {
      // Circular reference check
      if (seen.has(val)) {
        throw new TypeError('Converting circular structure to JSON');
      }
      seen.add(val);

      let result: string;
      
      if (Array.isArray(val)) {
        result = stringifyArray(val, currentIndent);
      } else {
        result = stringifyObject(val as Record<string, unknown>, currentIndent);
      }

      seen.delete(val);
      return result;
    }

    return undefined;
  }

  /**
   * Escapes and quotes a string value.
   */
  function stringifyString(str: string): string {
    let escaped = '';
    
    for (let i = 0; i < str.length; i++) {
      const char = str[i];
      const code = str.charCodeAt(i);

      switch (char) {
        case '"':
          escaped += '\\"';
          break;
        case '\\':
          escaped += '\\\\';
          break;
        case '\b':
          escaped += '\\b';
          break;
        case '\f':
          escaped += '\\f';
          break;
        case '\n':
          escaped += '\\n';
          break;
        case '\r':
          escaped += '\\r';
          break;
        case '\t':
          escaped += '\\t';
          break;
        default:
          // Escape control characters
          if (code < 32) {
            escaped += '\\u' + code.toString(16).padStart(4, '0');
          } else {
            escaped += char;
          }
      }
    }

    return '"' + escaped + '"';
  }

  /**
   * Stringifies an array.
   */
  function stringifyArray(arr: unknown[], currentIndent: string): string {
    if (arr.length === 0) {
      return '[]';
    }

    const nextIndent = indent ? currentIndent + indent : '';
    const separator = indent ? ',\n' + nextIndent : ',';
    const start = indent ? '[\n' + nextIndent : '[';
    const end = indent ? '\n' + currentIndent + ']' : ']';

    const items: string[] = [];

    for (let i = 0; i < arr.length; i++) {
      const stringified = stringify(arr[i], nextIndent, String(i));
      // In arrays, undefined/functions become null
      items.push(stringified ?? 'null');
    }

    return start + items.join(separator) + end;
  }

  /**
   * Stringifies an object.
   */
  function stringifyObject(obj: Record<string, unknown>, currentIndent: string): string {
    const keys = Object.keys(obj);
    
    if (keys.length === 0) {
      return '{}';
    }

    const nextIndent = indent ? currentIndent + indent : '';
    const separator = indent ? ',\n' + nextIndent : ',';
    const start = indent ? '{\n' + nextIndent : '{';
    const end = indent ? '\n' + currentIndent + '}' : '}';
    const colon = indent ? ': ' : ':';

    const pairs: string[] = [];

    for (const key of keys) {
      const value = obj[key];
      const stringifiedValue = stringify(value, nextIndent, key);
      
      // Skip undefined values in objects
      if (stringifiedValue !== undefined) {
        const stringifiedKey = stringifyString(key);
        pairs.push(stringifiedKey + colon + stringifiedValue);
      }
    }

    if (pairs.length === 0) {
      return '{}';
    }

    return start + pairs.join(separator) + end;
  }

  // Handle the root value
  const result = stringify(value, '', '');
  return result;
}

/**
 * Simplified version without replacer and space for interview clarity.
 */
export function simpleJsonStringify(value: unknown): string | undefined {
  const seen = new WeakSet<object>();

  function stringify(val: unknown): string | undefined {
    // Handle toJSON
    if (val !== null && typeof val === 'object' && 'toJSON' in val && typeof val.toJSON === 'function') {
      val = val.toJSON();
    }

    // Primitives
    if (val === null) return 'null';
    if (val === undefined) return undefined;
    if (typeof val === 'boolean') return String(val);
    if (typeof val === 'number') {
      return Number.isFinite(val) ? String(val) : 'null';
    }
    if (typeof val === 'string') {
      // Basic string escaping
      return '"' + val
        .replace(/\\/g, '\\\\')
        .replace(/"/g, '\\"')
        .replace(/\n/g, '\\n')
        .replace(/\r/g, '\\r')
        .replace(/\t/g, '\\t') + '"';
    }
    if (typeof val === 'function' || typeof val === 'symbol') {
      return undefined;
    }
    if (typeof val === 'bigint') {
      throw new TypeError('BigInt not supported');
    }

    // Objects
    if (typeof val === 'object') {
      if (seen.has(val)) {
        throw new TypeError('Circular reference');
      }
      seen.add(val);

      let result: string;

      if (Array.isArray(val)) {
        const items = val.map(item => stringify(item) ?? 'null');
        result = '[' + items.join(',') + ']';
      } else {
        const pairs: string[] = [];
        for (const key of Object.keys(val as Record<string, unknown>)) {
          const stringified = stringify((val as Record<string, unknown>)[key]);
          if (stringified !== undefined) {
            pairs.push('"' + key + '":' + stringified);
          }
        }
        result = '{' + pairs.join(',') + '}';
      }

      seen.delete(val);
      return result;
    }

    return undefined;
  }

  return stringify(value);
}

/**
 * JSON.parse implementation (bonus).
 */
export function jsonParse(text: string): unknown {
  let index = 0;

  function parseValue(): unknown {
    skipWhitespace();
    
    const char = text[index];
    
    if (char === '"') return parseString();
    if (char === '{') return parseObject();
    if (char === '[') return parseArray();
    if (char === 't') return parseTrue();
    if (char === 'f') return parseFalse();
    if (char === 'n') return parseNull();
    if (char === '-' || (char >= '0' && char <= '9')) return parseNumber();
    
    throw new SyntaxError(`Unexpected character at position ${index}`);
  }

  function skipWhitespace(): void {
    while (index < text.length && /\s/.test(text[index])) {
      index++;
    }
  }

  function parseString(): string {
    index++; // Skip opening quote
    let result = '';
    
    while (index < text.length && text[index] !== '"') {
      if (text[index] === '\\') {
        index++;
        const escaped = text[index];
        switch (escaped) {
          case '"': result += '"'; break;
          case '\\': result += '\\'; break;
          case '/': result += '/'; break;
          case 'b': result += '\b'; break;
          case 'f': result += '\f'; break;
          case 'n': result += '\n'; break;
          case 'r': result += '\r'; break;
          case 't': result += '\t'; break;
          case 'u':
            const hex = text.slice(index + 1, index + 5);
            result += String.fromCharCode(parseInt(hex, 16));
            index += 4;
            break;
          default:
            throw new SyntaxError('Invalid escape sequence');
        }
      } else {
        result += text[index];
      }
      index++;
    }
    
    index++; // Skip closing quote
    return result;
  }

  function parseNumber(): number {
    const start = index;
    
    if (text[index] === '-') index++;
    while (index < text.length && text[index] >= '0' && text[index] <= '9') index++;
    if (text[index] === '.') {
      index++;
      while (index < text.length && text[index] >= '0' && text[index] <= '9') index++;
    }
    if (text[index] === 'e' || text[index] === 'E') {
      index++;
      if (text[index] === '+' || text[index] === '-') index++;
      while (index < text.length && text[index] >= '0' && text[index] <= '9') index++;
    }
    
    return Number(text.slice(start, index));
  }

  function parseObject(): Record<string, unknown> {
    index++; // Skip {
    skipWhitespace();
    
    const obj: Record<string, unknown> = {};
    
    if (text[index] === '}') {
      index++;
      return obj;
    }
    
    while (true) {
      skipWhitespace();
      const key = parseString();
      skipWhitespace();
      
      if (text[index] !== ':') throw new SyntaxError('Expected colon');
      index++;
      
      const value = parseValue();
      obj[key] = value;
      
      skipWhitespace();
      if (text[index] === '}') {
        index++;
        return obj;
      }
      if (text[index] !== ',') throw new SyntaxError('Expected comma or closing brace');
      index++;
    }
  }

  function parseArray(): unknown[] {
    index++; // Skip [
    skipWhitespace();
    
    const arr: unknown[] = [];
    
    if (text[index] === ']') {
      index++;
      return arr;
    }
    
    while (true) {
      arr.push(parseValue());
      skipWhitespace();
      
      if (text[index] === ']') {
        index++;
        return arr;
      }
      if (text[index] !== ',') throw new SyntaxError('Expected comma or closing bracket');
      index++;
    }
  }

  function parseTrue(): boolean {
    if (text.slice(index, index + 4) === 'true') {
      index += 4;
      return true;
    }
    throw new SyntaxError('Invalid token');
  }

  function parseFalse(): boolean {
    if (text.slice(index, index + 5) === 'false') {
      index += 5;
      return false;
    }
    throw new SyntaxError('Invalid token');
  }

  function parseNull(): null {
    if (text.slice(index, index + 4) === 'null') {
      index += 4;
      return null;
    }
    throw new SyntaxError('Invalid token');
  }

  const result = parseValue();
  skipWhitespace();
  
  if (index < text.length) {
    throw new SyntaxError('Unexpected content after JSON');
  }
  
  return result;
}

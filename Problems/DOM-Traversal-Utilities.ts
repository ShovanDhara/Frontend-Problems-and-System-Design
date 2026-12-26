// DOM Traversal Utilities — DFS/BFS, getElementsByClassName, getElementsByStyle, Class Hierarchy, Find Identical Node

/**
 * Note: These utilities are designed for browser environments.
 * In Node.js, you would need jsdom or similar for testing.
 */

/**
 * Performs depth-first traversal of the DOM tree starting from a root element.
 * Visits each node before its children (pre-order traversal).
 * 
 * @param root - The root element to start traversal from
 * @param callback - Function called for each element visited
 */
export function traverseDFS(root: Element, callback: (el: Element) => void): void {
  // Visit current node first (pre-order)
  callback(root);
  
  // Then recursively visit all children
  for (let i = 0; i < root.children.length; i++) {
    traverseDFS(root.children[i], callback);
  }
}

/**
 * Iterative DFS using explicit stack - avoids call stack overflow for deep trees.
 * 
 * @param root - The root element to start traversal from
 * @param callback - Function called for each element visited
 */
export function traverseDFSIterative(root: Element, callback: (el: Element) => void): void {
  const stack: Element[] = [root];
  
  while (stack.length > 0) {
    const current = stack.pop()!;
    callback(current);
    
    // Push children in reverse order so leftmost child is processed first
    for (let i = current.children.length - 1; i >= 0; i--) {
      stack.push(current.children[i]);
    }
  }
}

/**
 * Performs breadth-first traversal of the DOM tree.
 * Visits all nodes at current depth before moving to next level.
 * 
 * @param root - The root element to start traversal from
 * @param callback - Function called for each element visited
 */
export function traverseBFS(root: Element, callback: (el: Element) => void): void {
  const queue: Element[] = [root];
  
  while (queue.length > 0) {
    // Dequeue from front (FIFO)
    const current = queue.shift()!;
    callback(current);
    
    // Enqueue all children
    for (let i = 0; i < current.children.length; i++) {
      queue.push(current.children[i]);
    }
  }
}

/**
 * Custom implementation of getElementsByClassName that finds all elements
 * with a specific class name within a subtree.
 * 
 * @param root - The root element to search within
 * @param className - The class name to search for
 * @returns Array of elements that have the specified class
 */
export function getElementsByClassName(root: Element, className: string): Element[] {
  const results: Element[] = [];
  
  // Use iterative DFS for efficiency
  const stack: Element[] = [root];
  
  while (stack.length > 0) {
    const current = stack.pop()!;
    
    // Check if current element has the class
    if (current.classList.contains(className)) {
      results.push(current);
    }
    
    // Add children to stack in reverse order
    for (let i = current.children.length - 1; i >= 0; i--) {
      stack.push(current.children[i]);
    }
  }
  
  return results;
}

/**
 * Finds all elements that have ALL of the specified classes.
 * 
 * @param root - The root element to search within
 * @param classNames - Array of class names that element must have
 * @returns Array of elements that have all specified classes
 */
export function getElementsByMultipleClasses(root: Element, classNames: string[]): Element[] {
  const results: Element[] = [];
  const stack: Element[] = [root];
  
  while (stack.length > 0) {
    const current = stack.pop()!;
    
    // Check if current element has ALL the classes
    const hasAllClasses = classNames.every(cls => current.classList.contains(cls));
    if (hasAllClasses) {
      results.push(current);
    }
    
    for (let i = current.children.length - 1; i >= 0; i--) {
      stack.push(current.children[i]);
    }
  }
  
  return results;
}

/**
 * Finds elements that match specific computed styles.
 * This checks the actual rendered styles, not just inline styles.
 * 
 * @param root - The root element to search within
 * @param styles - Object mapping CSS property names to expected values
 * @returns Array of elements matching the computed styles
 */
export function getElementsByStyle(
  root: Element,
  styles: Record<string, string>
): Element[] {
  const results: Element[] = [];
  const stack: Element[] = [root];
  
  while (stack.length > 0) {
    const current = stack.pop()!;
    
    // Get computed styles for the current element
    const computedStyle = window.getComputedStyle(current);
    
    // Check if all specified styles match
    let allMatch = true;
    for (const [property, expectedValue] of Object.entries(styles)) {
      // Convert camelCase to kebab-case for getPropertyValue
      const kebabProperty = property.replace(/([A-Z])/g, '-$1').toLowerCase();
      const actualValue = computedStyle.getPropertyValue(kebabProperty).trim();
      
      // Normalize values for comparison (e.g., "rgb(255, 0, 0)" vs "red")
      if (actualValue !== expectedValue && !valuesMatch(actualValue, expectedValue)) {
        allMatch = false;
        break;
      }
    }
    
    if (allMatch) {
      results.push(current);
    }
    
    for (let i = current.children.length - 1; i >= 0; i--) {
      stack.push(current.children[i]);
    }
  }
  
  return results;
}

/**
 * Helper to compare style values that might be in different formats.
 * E.g., "red" vs "rgb(255, 0, 0)" or "16px" vs "1em"
 */
function valuesMatch(actual: string, expected: string): boolean {
  // Simple normalization - remove spaces and lowercase
  const normalizedActual = actual.toLowerCase().replace(/\s+/g, '');
  const normalizedExpected = expected.toLowerCase().replace(/\s+/g, '');
  return normalizedActual === normalizedExpected;
}

/**
 * Finds elements matching a class hierarchy pattern like "a > b > c".
 * This means: find elements with class 'c' whose direct parent has class 'b'
 * whose direct parent has class 'a'.
 * 
 * @param root - The root element to search within
 * @param hierarchy - String like "parent > child > grandchild"
 * @returns Array of elements matching the deepest class in the hierarchy
 */
export function getByClassnameHierarchy(root: Element, hierarchy: string): Element[] {
  // Parse the hierarchy string into class names
  const classes = hierarchy.split('>').map(s => s.trim()).filter(Boolean);
  
  if (classes.length === 0) {
    return [];
  }
  
  const results: Element[] = [];
  const targetClass = classes[classes.length - 1]; // Deepest class in hierarchy
  
  // Find all elements with the target (deepest) class
  const candidates = getElementsByClassName(root, targetClass);
  
  // For each candidate, verify the ancestor chain matches
  for (const candidate of candidates) {
    if (matchesHierarchy(candidate, classes)) {
      results.push(candidate);
    }
  }
  
  return results;
}

/**
 * Checks if an element matches a class hierarchy by walking up its parent chain.
 * 
 * @param element - The element to check (should have the last class)
 * @param classes - Array of class names from outermost to innermost
 * @returns True if the element's ancestry matches the hierarchy
 */
function matchesHierarchy(element: Element, classes: string[]): boolean {
  let current: Element | null = element;
  
  // Walk the classes array from end to start (innermost to outermost)
  for (let i = classes.length - 1; i >= 0; i--) {
    if (!current) {
      return false; // Ran out of ancestors
    }
    
    if (!current.classList.contains(classes[i])) {
      return false; // Current element doesn't have required class
    }
    
    // Move to parent for next iteration
    current = current.parentElement;
  }
  
  return true;
}

/**
 * Given two identical DOM trees and a node from the first tree,
 * finds the corresponding node in the second tree.
 * 
 * Uses the index path from root - each index represents which child
 * to take at each level of the tree.
 * 
 * @param rootA - Root of the first tree
 * @param rootB - Root of the second tree (identical structure)
 * @param nodeInA - A node within the first tree
 * @returns The corresponding node in the second tree, or null if not found
 */
export function findIdenticalNode(
  rootA: Element,
  rootB: Element,
  nodeInA: Element
): Element | null {
  // Build the path from nodeInA to rootA as an array of child indices
  const path: number[] = [];
  let current: Element | null = nodeInA;
  
  while (current && current !== rootA) {
    const parent: Element | null = current.parentElement;
    if (!parent) {
      // nodeInA is not within rootA
      return null;
    }
    
    // Find the index of current among its siblings
    const index = Array.from(parent.children).indexOf(current);
    if (index === -1) {
      return null; // Shouldn't happen but handle gracefully
    }
    
    path.push(index);
    current = parent;
  }
  
  if (current !== rootA) {
    // nodeInA is not a descendant of rootA
    return null;
  }
  
  // Now walk the path in reverse from rootB to find the corresponding node
  let result: Element = rootB;
  
  for (let i = path.length - 1; i >= 0; i--) {
    const childIndex = path[i];
    if (childIndex >= result.children.length) {
      // Trees are not identical - second tree doesn't have this child
      return null;
    }
    result = result.children[childIndex];
  }
  
  return result;
}

/**
 * Collects all text content from an element and its descendants,
 * similar to element.textContent but with more control.
 * 
 * @param root - The root element
 * @param separator - Optional separator between text nodes
 * @returns Combined text content
 */
export function collectTextContent(root: Element, separator: string = ''): string {
  const textParts: string[] = [];
  
  function walk(node: Node): void {
    if (node.nodeType === Node.TEXT_NODE) {
      const text = node.textContent?.trim();
      if (text) {
        textParts.push(text);
      }
    } else if (node.nodeType === Node.ELEMENT_NODE) {
      for (let i = 0; i < node.childNodes.length; i++) {
        walk(node.childNodes[i]);
      }
    }
  }
  
  walk(root);
  return textParts.join(separator);
}

/**
 * Finds the lowest common ancestor (LCA) of two elements in the DOM tree.
 * 
 * @param elementA - First element
 * @param elementB - Second element
 * @returns The lowest common ancestor, or null if they don't share one
 */
export function findLowestCommonAncestor(
  elementA: Element,
  elementB: Element
): Element | null {
  // Collect all ancestors of elementA
  const ancestorsA = new Set<Element>();
  let currentA: Element | null = elementA;
  
  while (currentA) {
    ancestorsA.add(currentA);
    currentA = currentA.parentElement;
  }
  
  // Walk up from elementB until we find a common ancestor
  let currentB: Element | null = elementB;
  while (currentB) {
    if (ancestorsA.has(currentB)) {
      return currentB;
    }
    currentB = currentB.parentElement;
  }
  
  return null;
}

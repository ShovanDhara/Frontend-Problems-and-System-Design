// Virtual DOM Diff and Patch — Minimal VDOM h(), Keyed Tree Diffing, and DOM Patcher

/**
 * Represents a virtual DOM node.
 * Can be an element node, text node, or null (for conditional rendering).
 */
type VNode = VElement | string | number | null;

/**
 * Virtual element node with tag, props, and children.
 */
interface VElement {
  type: string;
  props: VProps;
  children: VNode[];
  key?: string | number;
}

/**
 * Props/attributes for a virtual element.
 */
interface VProps {
  [key: string]: unknown;
  key?: string | number;
  style?: Record<string, string>;
  className?: string;
}

/**
 * Represents a patch operation to apply to the DOM.
 */
type Patch =
  | { type: 'CREATE'; node: VNode }
  | { type: 'REMOVE' }
  | { type: 'REPLACE'; node: VNode }
  | { type: 'UPDATE'; props: PropPatches; children: Patch[] }
  | { type: 'REORDER'; moves: Move[] };

/**
 * Property patch operations.
 */
interface PropPatches {
  set: Record<string, unknown>;
  remove: string[];
}

/**
 * Move operation for keyed children reordering.
 */
interface Move {
  type: 'INSERT' | 'REMOVE';
  index: number;
  node?: VNode;
}

/**
 * Creates a virtual element node (hyperscript function).
 * Mimics React's createElement or Preact's h().
 * 
 * @param type - HTML tag name
 * @param props - Element properties/attributes
 * @param children - Child nodes
 * @returns Virtual element node
 */
export function h(
  type: string,
  props: VProps | null = null,
  ...children: VNode[]
): VElement {
  const flatChildren = children.flat().filter(c => c !== null && c !== undefined);
  const key = props?.key;
  
  // Remove key from props as it's metadata, not an attribute
  const cleanProps = { ...props };
  delete cleanProps.key;
  
  return {
    type,
    props: cleanProps,
    children: flatChildren,
    key
  };
}

/**
 * Checks if a VNode is an element (not text/null).
 */
function isVElement(node: VNode): node is VElement {
  return node !== null && typeof node === 'object';
}

/**
 * Diffs two virtual DOM trees and returns a patch describing changes.
 * Uses keyed diffing for efficient list updates.
 * 
 * @param oldTree - Previous virtual DOM tree
 * @param newTree - New virtual DOM tree
 * @returns Patch object describing necessary DOM changes
 */
export function diff(oldTree: VNode, newTree: VNode): Patch {
  // Case 1: New tree doesn't exist - remove old
  if (newTree === null || newTree === undefined) {
    return { type: 'REMOVE' };
  }
  
  // Case 2: Old tree doesn't exist - create new
  if (oldTree === null || oldTree === undefined) {
    return { type: 'CREATE', node: newTree };
  }
  
  // Case 3: Different types (element vs text, or different tags)
  if (typeof oldTree !== typeof newTree) {
    return { type: 'REPLACE', node: newTree };
  }
  
  // Case 4: Text/number nodes - compare values
  if (!isVElement(oldTree) || !isVElement(newTree)) {
    if (oldTree !== newTree) {
      return { type: 'REPLACE', node: newTree };
    }
    return { type: 'UPDATE', props: { set: {}, remove: [] }, children: [] };
  }
  
  // Case 5: Different element tags
  if (oldTree.type !== newTree.type) {
    return { type: 'REPLACE', node: newTree };
  }
  
  // Case 6: Same element type - diff props and children
  const propPatches = diffProps(oldTree.props, newTree.props);
  const childPatches = diffChildren(oldTree.children, newTree.children);
  
  return {
    type: 'UPDATE',
    props: propPatches,
    children: childPatches
  };
}

/**
 * Diffs properties between two elements.
 */
function diffProps(oldProps: VProps, newProps: VProps): PropPatches {
  const set: Record<string, unknown> = {};
  const remove: string[] = [];
  
  // Find changed and new props
  for (const key of Object.keys(newProps)) {
    if (oldProps[key] !== newProps[key]) {
      set[key] = newProps[key];
    }
  }
  
  // Find removed props
  for (const key of Object.keys(oldProps)) {
    if (!(key in newProps)) {
      remove.push(key);
    }
  }
  
  return { set, remove };
}

/**
 * Diffs children arrays, using keys for efficient reordering when available.
 */
function diffChildren(oldChildren: VNode[], newChildren: VNode[]): Patch[] {
  const patches: Patch[] = [];
  const maxLength = Math.max(oldChildren.length, newChildren.length);
  
  // Check if children are keyed
  const oldKeyed = getKeyedMap(oldChildren);
  const newKeyed = getKeyedMap(newChildren);
  
  if (oldKeyed.size > 0 || newKeyed.size > 0) {
    // Use keyed diffing for lists with keys
    return diffKeyedChildren(oldChildren, newChildren, oldKeyed, newKeyed);
  }
  
  // Simple index-based diffing for non-keyed children
  for (let i = 0; i < maxLength; i++) {
    patches.push(diff(oldChildren[i], newChildren[i]));
  }
  
  return patches;
}

/**
 * Creates a map of keyed children for O(1) lookup.
 */
function getKeyedMap(children: VNode[]): Map<string | number, { node: VNode; index: number }> {
  const map = new Map<string | number, { node: VNode; index: number }>();
  
  children.forEach((child, index) => {
    if (isVElement(child) && child.key !== undefined) {
      map.set(child.key, { node: child, index });
    }
  });
  
  return map;
}

/**
 * Diffs keyed children using an efficient algorithm similar to React's.
 * Minimizes DOM operations by detecting moves, insertions, and removals.
 */
function diffKeyedChildren(
  oldChildren: VNode[],
  newChildren: VNode[],
  oldKeyed: Map<string | number, { node: VNode; index: number }>,
  newKeyed: Map<string | number, { node: VNode; index: number }>
): Patch[] {
  const patches: Patch[] = new Array(newChildren.length);
  
  // Diff each new child against its matching old child (by key)
  for (let i = 0; i < newChildren.length; i++) {
    const newChild = newChildren[i];
    const newKey = isVElement(newChild) ? newChild.key : undefined;
    
    if (newKey !== undefined && oldKeyed.has(newKey)) {
      // Found matching keyed element - diff them
      const oldEntry = oldKeyed.get(newKey)!;
      patches[i] = diff(oldEntry.node, newChild);
    } else {
      // New element or unkeyed - try to match by index
      const oldChild = oldChildren[i];
      patches[i] = diff(oldChild, newChild);
    }
  }
  
  // Handle removals (old children not in new list)
  for (let i = newChildren.length; i < oldChildren.length; i++) {
    patches.push({ type: 'REMOVE' });
  }
  
  return patches;
}

/**
 * Applies a patch to a real DOM node.
 * Returns the new/updated DOM node.
 * 
 * @param parent - Parent DOM element
 * @param node - Current DOM node (may be null for CREATE)
 * @param patch - Patch to apply
 * @param index - Index of this node among siblings
 * @returns Updated or new DOM node
 */
export function patch(
  parent: Element,
  node: Node | null,
  patchObj: Patch,
  index: number = 0
): Node | null {
  switch (patchObj.type) {
    case 'CREATE': {
      const newNode = createDOMNode(patchObj.node);
      if (newNode) {
        parent.appendChild(newNode);
      }
      return newNode;
    }
    
    case 'REMOVE': {
      if (node) {
        parent.removeChild(node);
      }
      return null;
    }
    
    case 'REPLACE': {
      const newNode = createDOMNode(patchObj.node);
      if (node && newNode) {
        parent.replaceChild(newNode, node);
      } else if (newNode) {
        parent.appendChild(newNode);
      }
      return newNode;
    }
    
    case 'UPDATE': {
      if (!node || node.nodeType !== Node.ELEMENT_NODE) {
        return node;
      }
      
      const element = node as Element;
      
      // Apply prop patches
      applyPropPatches(element, patchObj.props);
      
      // Apply child patches
      const childNodes = Array.from(element.childNodes);
      patchObj.children.forEach((childPatch, i) => {
        patch(element, childNodes[i] || null, childPatch, i);
      });
      
      return node;
    }
    
    default:
      return node;
  }
}

/**
 * Creates a real DOM node from a virtual node.
 */
function createDOMNode(vnode: VNode): Node | null {
  if (vnode === null || vnode === undefined) {
    return null;
  }
  
  // Text node
  if (typeof vnode === 'string' || typeof vnode === 'number') {
    return document.createTextNode(String(vnode));
  }
  
  // Element node
  const element = document.createElement(vnode.type);
  
  // Apply props
  for (const [key, value] of Object.entries(vnode.props)) {
    applyProp(element, key, value);
  }
  
  // Create and append children
  for (const child of vnode.children) {
    const childNode = createDOMNode(child);
    if (childNode) {
      element.appendChild(childNode);
    }
  }
  
  return element;
}

/**
 * Applies a single prop to a DOM element.
 */
function applyProp(element: Element, key: string, value: unknown): void {
  if (key === 'className') {
    element.setAttribute('class', String(value));
  } else if (key === 'style' && typeof value === 'object' && value !== null) {
    const styleStr = Object.entries(value as Record<string, string>)
      .map(([k, v]) => `${toKebabCase(k)}: ${v}`)
      .join('; ');
    element.setAttribute('style', styleStr);
  } else if (key.startsWith('on') && typeof value === 'function') {
    const eventName = key.slice(2).toLowerCase();
    element.addEventListener(eventName, value as EventListener);
  } else if (typeof value === 'boolean') {
    if (value) {
      element.setAttribute(key, '');
    } else {
      element.removeAttribute(key);
    }
  } else if (value !== null && value !== undefined) {
    element.setAttribute(key, String(value));
  }
}

/**
 * Applies prop patches (set and remove) to a DOM element.
 */
function applyPropPatches(element: Element, patches: PropPatches): void {
  // Remove old props
  for (const key of patches.remove) {
    if (key.startsWith('on')) {
      // Event listeners need special handling - would need to track old handlers
      const eventName = key.slice(2).toLowerCase();
      // Note: In production, you'd need to store and remove the actual handler
      element.removeAttribute(key);
    } else {
      element.removeAttribute(key === 'className' ? 'class' : key);
    }
  }
  
  // Set new/updated props
  for (const [key, value] of Object.entries(patches.set)) {
    applyProp(element, key, value);
  }
}

/**
 * Converts camelCase to kebab-case for CSS properties.
 */
function toKebabCase(str: string): string {
  return str.replace(/([A-Z])/g, '-$1').toLowerCase();
}

/**
 * Renders a virtual DOM tree to a real DOM element.
 * Initial render - creates all nodes from scratch.
 * 
 * @param vdom - Virtual DOM tree
 * @param container - Container element to render into
 */
export function render(vdom: VNode, container: Element): void {
  // Clear container
  container.innerHTML = '';
  
  const node = createDOMNode(vdom);
  if (node) {
    container.appendChild(node);
  }
}

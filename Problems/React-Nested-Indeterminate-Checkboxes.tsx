// React Nested Indeterminate Checkboxes — (Google) Arbitrary-depth tree checkboxes with parent/child sync and indeterminate state

import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';

/**
 * Represents a node in the checkbox tree.
 */
interface TreeNode {
  id: string;
  label: string;
  children?: TreeNode[];
}

/**
 * Checked state for a node.
 */
type CheckedState = boolean | 'indeterminate';

/**
 * Props for the CheckboxTree component.
 */
interface CheckboxTreeProps {
  /** Tree data structure */
  nodes: TreeNode[];
  /** Initially checked node IDs */
  defaultChecked?: string[];
  /** Callback when checked state changes */
  onChange?: (checkedIds: string[]) => void;
}

/**
 * Props for individual tree node components.
 */
interface TreeNodeItemProps {
  node: TreeNode;
  depth: number;
  checkedState: CheckedState;
  onToggle: (nodeId: string) => void;
}

/**
 * Gets all descendant IDs of a node.
 */
function getDescendantIds(node: TreeNode): string[] {
  const ids: string[] = [];
  
  function collect(n: TreeNode) {
    ids.push(n.id);
    n.children?.forEach(collect);
  }
  
  node.children?.forEach(collect);
  return ids;
}

/**
 * Gets all node IDs in a tree.
 */
function getAllNodeIds(nodes: TreeNode[]): string[] {
  const ids: string[] = [];
  
  function collect(node: TreeNode) {
    ids.push(node.id);
    node.children?.forEach(collect);
  }
  
  nodes.forEach(collect);
  return ids;
}

/**
 * Builds a map of node ID to parent ID.
 */
function buildParentMap(nodes: TreeNode[]): Map<string, string | null> {
  const map = new Map<string, string | null>();
  
  function traverse(node: TreeNode, parentId: string | null) {
    map.set(node.id, parentId);
    node.children?.forEach(child => traverse(child, node.id));
  }
  
  nodes.forEach(node => traverse(node, null));
  return map;
}

/**
 * Builds a map of node ID to node.
 */
function buildNodeMap(nodes: TreeNode[]): Map<string, TreeNode> {
  const map = new Map<string, TreeNode>();
  
  function traverse(node: TreeNode) {
    map.set(node.id, node);
    node.children?.forEach(traverse);
  }
  
  nodes.forEach(traverse);
  return map;
}

/**
 * Individual checkbox tree node with indeterminate support.
 */
const TreeNodeItem = React.memo(function TreeNodeItem({
  node,
  depth,
  checkedState,
  onToggle
}: TreeNodeItemProps) {
  const checkboxRef = useRef<HTMLInputElement>(null);
  const hasChildren = node.children && node.children.length > 0;
  
  // Set the indeterminate property (can't be set via JSX)
  useEffect(() => {
    if (checkboxRef.current) {
      checkboxRef.current.indeterminate = checkedState === 'indeterminate';
    }
  }, [checkedState]);

  const handleChange = useCallback(() => {
    onToggle(node.id);
  }, [node.id, onToggle]);

  return (
    <div style={{ marginLeft: `${depth * 24}px` }}>
      <label
        style={{
          display: 'flex',
          alignItems: 'center',
          padding: '6px 0',
          cursor: 'pointer',
          userSelect: 'none'
        }}
      >
        <input
          ref={checkboxRef}
          type="checkbox"
          checked={checkedState === true}
          onChange={handleChange}
          style={{
            width: '18px',
            height: '18px',
            marginRight: '8px',
            cursor: 'pointer'
          }}
        />
        <span style={{ fontSize: '14px', color: '#333' }}>
          {node.label}
        </span>
        {hasChildren && (
          <span style={{ marginLeft: '8px', fontSize: '12px', color: '#888' }}>
            ({node.children!.length})
          </span>
        )}
      </label>
    </div>
  );
});

/**
 * Checkbox tree component with arbitrary depth and indeterminate states.
 * 
 * Features:
 * - Checking a parent checks all descendants
 * - Unchecking a parent unchecks all descendants
 * - Partial child selection shows indeterminate state on parent
 * - Bidirectional sync: parent ↔ children
 */
export function CheckboxTree({
  nodes,
  defaultChecked = [],
  onChange
}: CheckboxTreeProps) {
  // Set of checked node IDs
  const [checkedIds, setCheckedIds] = useState<Set<string>>(new Set(defaultChecked));
  
  // Build lookup maps
  const parentMap = useMemo(() => buildParentMap(nodes), [nodes]);
  const nodeMap = useMemo(() => buildNodeMap(nodes), [nodes]);
  
  /**
   * Calculates the checked state for a node based on its descendants.
   */
  const getNodeState = useCallback((nodeId: string): CheckedState => {
    const node = nodeMap.get(nodeId);
    if (!node) return false;
    
    // If no children, just return checked state
    if (!node.children || node.children.length === 0) {
      return checkedIds.has(nodeId);
    }
    
    // Check all descendants
    const descendantIds = getDescendantIds(node);
    const checkedCount = descendantIds.filter(id => checkedIds.has(id)).length;
    
    if (checkedCount === 0) {
      return false;
    }
    if (checkedCount === descendantIds.length) {
      return true;
    }
    return 'indeterminate';
  }, [checkedIds, nodeMap]);
  
  /**
   * Toggles a node and updates descendants/ancestors accordingly.
   */
  const handleToggle = useCallback((nodeId: string) => {
    setCheckedIds(prev => {
      const newChecked = new Set(prev);
      const node = nodeMap.get(nodeId);
      if (!node) return prev;
      
      // Determine if we're checking or unchecking
      const currentState = getNodeState(nodeId);
      const shouldCheck = currentState !== true;
      
      // Update this node
      if (shouldCheck) {
        newChecked.add(nodeId);
      } else {
        newChecked.delete(nodeId);
      }
      
      // Update all descendants
      const descendantIds = getDescendantIds(node);
      for (const id of descendantIds) {
        if (shouldCheck) {
          newChecked.add(id);
        } else {
          newChecked.delete(id);
        }
      }
      
      // No need to explicitly update ancestors - their state is computed
      
      return newChecked;
    });
  }, [nodeMap, getNodeState]);
  
  // Notify parent of changes
  useEffect(() => {
    onChange?.(Array.from(checkedIds));
  }, [checkedIds, onChange]);

  /**
   * Renders a node and its children recursively.
   */
  const renderNode = (node: TreeNode, depth: number): React.ReactNode => {
    return (
      <div key={node.id}>
        <TreeNodeItem
          node={node}
          depth={depth}
          checkedState={getNodeState(node.id)}
          onToggle={handleToggle}
        />
        {node.children?.map(child => renderNode(child, depth + 1))}
      </div>
    );
  };

  /**
   * Gets the list of fully checked leaf nodes.
   */
  const getCheckedLeaves = (): string[] => {
    const leaves: string[] = [];
    
    function findLeaves(node: TreeNode) {
      if (!node.children || node.children.length === 0) {
        if (checkedIds.has(node.id)) {
          leaves.push(node.id);
        }
      } else {
        node.children.forEach(findLeaves);
      }
    }
    
    nodes.forEach(findLeaves);
    return leaves;
  };

  return (
    <div>
      {/* Tree */}
      <div
        role="tree"
        aria-label="Checkbox tree"
        style={{
          border: '1px solid #e0e0e0',
          borderRadius: '8px',
          padding: '12px',
          backgroundColor: '#fafafa'
        }}
      >
        {nodes.map(node => renderNode(node, 0))}
      </div>
      
      {/* Selection summary */}
      <div style={{ marginTop: '16px', fontSize: '14px', color: '#666' }}>
        Selected items: {getCheckedLeaves().length} leaf nodes
      </div>
    </div>
  );
}

/**
 * Demo component with sample data.
 */
export function CheckboxTreeDemo() {
  const sampleTree: TreeNode[] = [
    {
      id: 'fruits',
      label: 'Fruits',
      children: [
        {
          id: 'citrus',
          label: 'Citrus',
          children: [
            { id: 'orange', label: 'Orange' },
            { id: 'lemon', label: 'Lemon' },
            { id: 'lime', label: 'Lime' }
          ]
        },
        {
          id: 'berries',
          label: 'Berries',
          children: [
            { id: 'strawberry', label: 'Strawberry' },
            { id: 'blueberry', label: 'Blueberry' }
          ]
        },
        { id: 'apple', label: 'Apple' },
        { id: 'banana', label: 'Banana' }
      ]
    },
    {
      id: 'vegetables',
      label: 'Vegetables',
      children: [
        {
          id: 'leafy',
          label: 'Leafy Greens',
          children: [
            { id: 'spinach', label: 'Spinach' },
            { id: 'kale', label: 'Kale' },
            { id: 'lettuce', label: 'Lettuce' }
          ]
        },
        { id: 'carrot', label: 'Carrot' },
        { id: 'potato', label: 'Potato' }
      ]
    },
    {
      id: 'dairy',
      label: 'Dairy',
      children: [
        { id: 'milk', label: 'Milk' },
        { id: 'cheese', label: 'Cheese' },
        { id: 'yogurt', label: 'Yogurt' }
      ]
    }
  ];

  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  return (
    <div style={{ padding: '20px', fontFamily: 'system-ui', maxWidth: '400px' }}>
      <h2>Nested Checkboxes with Indeterminate State</h2>
      <p style={{ color: '#666', fontSize: '14px', marginBottom: '20px' }}>
        Check a parent to select all children. Partial selection shows indeterminate state.
      </p>
      
      <CheckboxTree
        nodes={sampleTree}
        defaultChecked={['orange', 'lemon']}
        onChange={setSelectedIds}
      />
      
      {/* Debug: show selected IDs */}
      <details style={{ marginTop: '20px' }}>
        <summary style={{ cursor: 'pointer', color: '#666' }}>
          Selected IDs ({selectedIds.length})
        </summary>
        <pre style={{ fontSize: '12px', backgroundColor: '#f5f5f5', padding: '8px', borderRadius: '4px', overflow: 'auto' }}>
          {JSON.stringify(selectedIds, null, 2)}
        </pre>
      </details>
    </div>
  );
}

export default CheckboxTree;

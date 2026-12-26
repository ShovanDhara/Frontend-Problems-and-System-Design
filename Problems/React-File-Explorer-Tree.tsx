// React File Explorer Tree — Performant expandable/collapsible nested tree with memoized nodes, add/rename/delete

import React, { useState, useCallback, useMemo, memo } from 'react';

/**
 * Represents a file or folder in the file system tree.
 */
interface FileNode {
  id: string;
  name: string;
  type: 'file' | 'folder';
  children?: FileNode[];
}

/**
 * Props for the FileExplorer component.
 */
interface FileExplorerProps {
  /** Initial file tree data */
  initialData: FileNode[];
  /** Callback when a file/folder is selected */
  onSelect?: (node: FileNode, path: string[]) => void;
  /** Callback when tree structure changes */
  onChange?: (data: FileNode[]) => void;
}

/**
 * Props for individual tree nodes.
 */
interface TreeNodeProps {
  node: FileNode;
  depth: number;
  path: string[];
  expandedIds: Set<string>;
  selectedId: string | null;
  onToggle: (id: string) => void;
  onSelect: (node: FileNode, path: string[]) => void;
  onAdd: (parentId: string, type: 'file' | 'folder') => void;
  onRename: (id: string, newName: string) => void;
  onDelete: (id: string) => void;
}

/**
 * Memoized tree node component.
 * Uses React.memo to prevent unnecessary re-renders when other nodes change.
 */
const TreeNode = memo(function TreeNode({
  node,
  depth,
  path,
  expandedIds,
  selectedId,
  onToggle,
  onSelect,
  onAdd,
  onRename,
  onDelete
}: TreeNodeProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [editValue, setEditValue] = useState(node.name);
  
  const isExpanded = expandedIds.has(node.id);
  const isSelected = selectedId === node.id;
  const hasChildren = node.type === 'folder' && node.children && node.children.length > 0;
  const currentPath = [...path, node.name];

  // Handle node click for selection
  const handleClick = useCallback(() => {
    onSelect(node, currentPath);
    if (node.type === 'folder') {
      onToggle(node.id);
    }
  }, [node, currentPath, onSelect, onToggle]);

  // Handle keyboard navigation
  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      handleClick();
    } else if (e.key === 'F2') {
      e.preventDefault();
      setIsEditing(true);
    } else if (e.key === 'Delete') {
      e.preventDefault();
      onDelete(node.id);
    }
  }, [handleClick, onDelete, node.id]);

  // Handle rename submit
  const handleRenameSubmit = useCallback(() => {
    if (editValue.trim() && editValue !== node.name) {
      onRename(node.id, editValue.trim());
    } else {
      setEditValue(node.name);
    }
    setIsEditing(false);
  }, [editValue, node.id, node.name, onRename]);

  // Handle rename input keydown
  const handleRenameKeyDown = useCallback((e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      handleRenameSubmit();
    } else if (e.key === 'Escape') {
      setEditValue(node.name);
      setIsEditing(false);
    }
  }, [handleRenameSubmit, node.name]);

  // Styles
  const nodeStyle: React.CSSProperties = {
    display: 'flex',
    alignItems: 'center',
    padding: '4px 8px',
    paddingLeft: `${depth * 20 + 8}px`,
    cursor: 'pointer',
    backgroundColor: isSelected ? '#e3f2fd' : 'transparent',
    borderRadius: '4px',
    userSelect: 'none'
  };

  const iconStyle: React.CSSProperties = {
    marginRight: '8px',
    width: '16px',
    textAlign: 'center'
  };

  const actionsStyle: React.CSSProperties = {
    marginLeft: 'auto',
    display: 'flex',
    gap: '4px',
    opacity: 0,
    transition: 'opacity 0.15s'
  };

  return (
    <div>
      {/* Node row */}
      <div
        style={nodeStyle}
        onClick={handleClick}
        onKeyDown={handleKeyDown}
        tabIndex={0}
        role="treeitem"
        aria-expanded={node.type === 'folder' ? isExpanded : undefined}
        aria-selected={isSelected}
        onMouseEnter={(e) => {
          const actions = e.currentTarget.querySelector('.actions') as HTMLElement;
          if (actions) actions.style.opacity = '1';
        }}
        onMouseLeave={(e) => {
          const actions = e.currentTarget.querySelector('.actions') as HTMLElement;
          if (actions) actions.style.opacity = '0';
        }}
      >
        {/* Expand/collapse icon for folders */}
        <span style={iconStyle}>
          {node.type === 'folder' ? (isExpanded ? '📂' : '📁') : '📄'}
        </span>
        
        {/* Name display or edit input */}
        {isEditing ? (
          <input
            type="text"
            value={editValue}
            onChange={(e) => setEditValue(e.target.value)}
            onBlur={handleRenameSubmit}
            onKeyDown={handleRenameKeyDown}
            autoFocus
            style={{ padding: '2px 4px', fontSize: 'inherit' }}
            onClick={(e) => e.stopPropagation()}
          />
        ) : (
          <span>{node.name}</span>
        )}
        
        {/* Action buttons */}
        <div className="actions" style={actionsStyle}>
          {node.type === 'folder' && (
            <>
              <button
                onClick={(e) => { e.stopPropagation(); onAdd(node.id, 'file'); }}
                title="Add file"
                style={{ padding: '2px 6px', fontSize: '12px' }}
              >
                +📄
              </button>
              <button
                onClick={(e) => { e.stopPropagation(); onAdd(node.id, 'folder'); }}
                title="Add folder"
                style={{ padding: '2px 6px', fontSize: '12px' }}
              >
                +📁
              </button>
            </>
          )}
          <button
            onClick={(e) => { e.stopPropagation(); setIsEditing(true); }}
            title="Rename"
            style={{ padding: '2px 6px', fontSize: '12px' }}
          >
            ✏️
          </button>
          <button
            onClick={(e) => { e.stopPropagation(); onDelete(node.id); }}
            title="Delete"
            style={{ padding: '2px 6px', fontSize: '12px' }}
          >
            🗑️
          </button>
        </div>
      </div>
      
      {/* Children (only render if folder is expanded) */}
      {node.type === 'folder' && isExpanded && node.children && (
        <div role="group">
          {node.children.map(child => (
            <TreeNode
              key={child.id}
              node={child}
              depth={depth + 1}
              path={currentPath}
              expandedIds={expandedIds}
              selectedId={selectedId}
              onToggle={onToggle}
              onSelect={onSelect}
              onAdd={onAdd}
              onRename={onRename}
              onDelete={onDelete}
            />
          ))}
        </div>
      )}
    </div>
  );
});

/**
 * Generates a unique ID for new nodes.
 */
function generateId(): string {
  return `node_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}

/**
 * Recursively updates a node in the tree.
 */
function updateNodeInTree(
  nodes: FileNode[],
  targetId: string,
  updater: (node: FileNode) => FileNode | null
): FileNode[] {
  return nodes.reduce<FileNode[]>((acc, node) => {
    if (node.id === targetId) {
      const updated = updater(node);
      if (updated) {
        acc.push(updated);
      }
      // If updater returns null, node is deleted
    } else {
      const updatedNode = { ...node };
      if (node.children) {
        updatedNode.children = updateNodeInTree(node.children, targetId, updater);
      }
      acc.push(updatedNode);
    }
    return acc;
  }, []);
}

/**
 * Adds a child node to a parent folder.
 */
function addNodeToParent(
  nodes: FileNode[],
  parentId: string,
  newNode: FileNode
): FileNode[] {
  return nodes.map(node => {
    if (node.id === parentId && node.type === 'folder') {
      return {
        ...node,
        children: [...(node.children || []), newNode]
      };
    }
    if (node.children) {
      return {
        ...node,
        children: addNodeToParent(node.children, parentId, newNode)
      };
    }
    return node;
  });
}

/**
 * FileExplorer component - main container for the file tree.
 */
export function FileExplorer({ initialData, onSelect, onChange }: FileExplorerProps) {
  const [data, setData] = useState<FileNode[]>(initialData);
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());
  const [selectedId, setSelectedId] = useState<string | null>(null);

  // Toggle folder expansion
  const handleToggle = useCallback((id: string) => {
    setExpandedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }, []);

  // Handle node selection
  const handleSelect = useCallback((node: FileNode, path: string[]) => {
    setSelectedId(node.id);
    onSelect?.(node, path);
  }, [onSelect]);

  // Add new file or folder
  const handleAdd = useCallback((parentId: string, type: 'file' | 'folder') => {
    const newNode: FileNode = {
      id: generateId(),
      name: type === 'file' ? 'New File' : 'New Folder',
      type,
      children: type === 'folder' ? [] : undefined
    };
    
    setData(prev => {
      const updated = addNodeToParent(prev, parentId, newNode);
      onChange?.(updated);
      return updated;
    });
    
    // Expand parent to show new node
    setExpandedIds(prev => new Set([...prev, parentId]));
  }, [onChange]);

  // Rename a node
  const handleRename = useCallback((id: string, newName: string) => {
    setData(prev => {
      const updated = updateNodeInTree(prev, id, node => ({
        ...node,
        name: newName
      }));
      onChange?.(updated);
      return updated;
    });
  }, [onChange]);

  // Delete a node
  const handleDelete = useCallback((id: string) => {
    setData(prev => {
      const updated = updateNodeInTree(prev, id, () => null);
      onChange?.(updated);
      return updated;
    });
    
    if (selectedId === id) {
      setSelectedId(null);
    }
  }, [onChange, selectedId]);

  // Container styles
  const containerStyle: React.CSSProperties = {
    fontFamily: 'system-ui, -apple-system, sans-serif',
    fontSize: '14px',
    border: '1px solid #e0e0e0',
    borderRadius: '8px',
    padding: '8px',
    maxHeight: '400px',
    overflow: 'auto'
  };

  return (
    <div style={containerStyle} role="tree" aria-label="File Explorer">
      {data.map(node => (
        <TreeNode
          key={node.id}
          node={node}
          depth={0}
          path={[]}
          expandedIds={expandedIds}
          selectedId={selectedId}
          onToggle={handleToggle}
          onSelect={handleSelect}
          onAdd={handleAdd}
          onRename={handleRename}
          onDelete={handleDelete}
        />
      ))}
    </div>
  );
}

/**
 * Example usage component demonstrating the FileExplorer.
 */
export function FileExplorerDemo() {
  const sampleData: FileNode[] = [
    {
      id: '1',
      name: 'src',
      type: 'folder',
      children: [
        {
          id: '2',
          name: 'components',
          type: 'folder',
          children: [
            { id: '3', name: 'Button.tsx', type: 'file' },
            { id: '4', name: 'Input.tsx', type: 'file' }
          ]
        },
        { id: '5', name: 'App.tsx', type: 'file' },
        { id: '6', name: 'index.tsx', type: 'file' }
      ]
    },
    {
      id: '7',
      name: 'public',
      type: 'folder',
      children: [
        { id: '8', name: 'index.html', type: 'file' }
      ]
    },
    { id: '9', name: 'package.json', type: 'file' },
    { id: '10', name: 'README.md', type: 'file' }
  ];

  return (
    <div style={{ padding: '20px', maxWidth: '400px' }}>
      <h2>File Explorer</h2>
      <FileExplorer
        initialData={sampleData}
        onSelect={(node, path) => console.log('Selected:', node.name, 'Path:', path.join('/'))}
        onChange={(data) => console.log('Tree updated:', data)}
      />
    </div>
  );
}

export default FileExplorer;

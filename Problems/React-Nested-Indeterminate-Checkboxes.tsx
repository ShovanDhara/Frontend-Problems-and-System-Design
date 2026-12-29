// Problem: Nested checkboxes
// Checking a parent checks all descendants.
// If only some descendants are checked, the parent is indeterminate.
//
// How it works:
// Selection is stored by node ID. Recursive status calculations support
// parents at any depth and keep all descendants synchronized.

import { useState } from 'react';

type TreeNode = {
  id: string;
  label: string;
  children?: TreeNode[];
};

const TREE: TreeNode = {
  id: 'all',
  label: 'All',
  children: [
    {
      id: 'docs',
      label: 'Docs',
      children: [
        { id: 'work', label: 'Work' },
        { id: 'personal', label: 'Personal' },
      ],
    },
    {
      id: 'photos',
      label: 'Photos',
      children: [
        {
          id: 'travel',
          label: 'Travel',
          children: [
            { id: 'summer', label: 'Summer' },
            { id: 'winter', label: 'Winter' },
          ],
        },
        { id: 'family', label: 'Family' },
      ],
    },
  ],
};

function getDescendantIds(node: TreeNode): string[] {
  return [node.id, ...(node.children ?? []).flatMap((child) => getDescendantIds(child))];
}

function CheckboxNode({
  node,
  checked,
  onToggle,
}: {
  node: TreeNode;
  checked: Set<string>;
  onToggle: (node: TreeNode) => void;
}) {
  const descendants = getDescendantIds(node);
  const checkedCount = descendants.filter((id) => checked.has(id)).length;
  const allChecked = checkedCount === descendants.length;
  const someChecked = checkedCount > 0 && !allChecked;

  return (
    <div>
      <label>
        <input
          type="checkbox"
          checked={allChecked}
          ref={(el) => {
            // indeterminate is a DOM property, not a React attribute.
            if (el) el.indeterminate = someChecked;
          }}
          onChange={() => onToggle(node)}
        />
        {node.label}
      </label>
      {node.children?.length ? (
        <div style={{ marginLeft: 16 }}>
          {node.children.map((child) => (
            <CheckboxNode key={child.id} node={child} checked={checked} onToggle={onToggle} />
          ))}
        </div>
      ) : null}
    </div>
  );
}

export function NestedCheckboxes() {
  const [checked, setChecked] = useState<Set<string>>(new Set());

  const toggleNode = (node: TreeNode) => {
    const descendants = getDescendantIds(node);
    const allChecked = descendants.every((id) => checked.has(id));

    setChecked((current) => {
      const next = new Set(current);
      for (const id of descendants) {
        if (allChecked) next.delete(id);
        else next.add(id);
      }
      return next;
    });
  };

  return (
    <section>
      <CheckboxNode node={TREE} checked={checked} onToggle={toggleNode} />
    </section>
  );
}

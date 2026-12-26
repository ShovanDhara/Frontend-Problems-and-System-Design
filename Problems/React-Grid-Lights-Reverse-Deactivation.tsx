// React Grid Lights Reverse Deactivation — (Uber) Masked N×N grid, activate cells, deactivate in reverse order, lock input during deactivation

import React, { useState, useCallback, useRef } from 'react';

/**
 * Configuration for the grid.
 */
interface GridConfig {
  rows: number;
  cols: number;
  /** Array of [row, col] pairs that should be disabled (masked) */
  disabledCells?: Array<[number, number]>;
}

/**
 * Represents the state of a cell.
 */
type CellState = 'inactive' | 'active' | 'deactivating';

/**
 * Props for the GridLights component.
 */
interface GridLightsProps {
  config: GridConfig;
  /** Delay between deactivations in ms (default: 300) */
  deactivationDelay?: number;
  /** Callback when all cells are deactivated */
  onComplete?: () => void;
}

/**
 * Grid lights component with reverse deactivation.
 * 
 * Features:
 * - Click cells to activate them (light turns on)
 * - When all activatable cells are lit, they deactivate in reverse order
 * - Input is locked during the deactivation sequence
 * - Supports masked/disabled cells
 */
export function GridLights({
  config,
  deactivationDelay = 300,
  onComplete
}: GridLightsProps) {
  const { rows, cols, disabledCells = [] } = config;
  
  // Track which cells are active and their activation order
  const [activeCells, setActiveCells] = useState<Set<string>>(new Set());
  const [activationOrder, setActivationOrder] = useState<string[]>([]);
  const [isDeactivating, setIsDeactivating] = useState(false);
  const [currentDeactivating, setCurrentDeactivating] = useState<string | null>(null);
  
  // Create a set of disabled cell keys for O(1) lookup
  const disabledSet = useRef(
    new Set(disabledCells.map(([r, c]) => `${r}-${c}`))
  );

  /**
   * Calculate total activatable cells.
   */
  const totalActivatable = rows * cols - disabledCells.length;

  /**
   * Checks if a cell is disabled.
   */
  const isCellDisabled = useCallback((row: number, col: number): boolean => {
    return disabledSet.current.has(`${row}-${col}`);
  }, []);

  /**
   * Checks if a cell is active.
   */
  const isCellActive = useCallback((row: number, col: number): boolean => {
    return activeCells.has(`${row}-${col}`);
  }, [activeCells]);

  /**
   * Runs the deactivation sequence in reverse order.
   */
  const runDeactivationSequence = useCallback(async (order: string[]) => {
    setIsDeactivating(true);
    
    // Deactivate in reverse order
    for (let i = order.length - 1; i >= 0; i--) {
      const cellKey = order[i];
      
      // Highlight the cell being deactivated
      setCurrentDeactivating(cellKey);
      
      // Wait for the delay
      await new Promise(resolve => setTimeout(resolve, deactivationDelay));
      
      // Deactivate the cell
      setActiveCells(prev => {
        const next = new Set(prev);
        next.delete(cellKey);
        return next;
      });
    }
    
    // Reset state
    setCurrentDeactivating(null);
    setActivationOrder([]);
    setIsDeactivating(false);
    
    // Callback
    onComplete?.();
  }, [deactivationDelay, onComplete]);

  /**
   * Handles cell click to activate it.
   */
  const handleCellClick = useCallback((row: number, col: number) => {
    // Don't allow interaction during deactivation
    if (isDeactivating) return;
    
    const cellKey = `${row}-${col}`;
    
    // Don't activate disabled or already active cells
    if (isCellDisabled(row, col) || activeCells.has(cellKey)) return;
    
    // Activate the cell
    const newActiveCells = new Set(activeCells);
    newActiveCells.add(cellKey);
    
    const newOrder = [...activationOrder, cellKey];
    
    setActiveCells(newActiveCells);
    setActivationOrder(newOrder);
    
    // Check if all activatable cells are now active
    if (newActiveCells.size === totalActivatable) {
      // Start deactivation sequence
      runDeactivationSequence(newOrder);
    }
  }, [isDeactivating, isCellDisabled, activeCells, activationOrder, totalActivatable, runDeactivationSequence]);

  /**
   * Resets the grid.
   */
  const handleReset = useCallback(() => {
    if (isDeactivating) return;
    setActiveCells(new Set());
    setActivationOrder([]);
  }, [isDeactivating]);

  /**
   * Gets the visual state of a cell.
   */
  const getCellState = useCallback((row: number, col: number): CellState => {
    const cellKey = `${row}-${col}`;
    
    if (currentDeactivating === cellKey) {
      return 'deactivating';
    }
    
    if (activeCells.has(cellKey)) {
      return 'active';
    }
    
    return 'inactive';
  }, [activeCells, currentDeactivating]);

  /**
   * Gets the background color based on cell state.
   */
  const getCellColor = (row: number, col: number): string => {
    if (isCellDisabled(row, col)) {
      return 'transparent';
    }
    
    const state = getCellState(row, col);
    
    switch (state) {
      case 'active':
        return '#4caf50'; // Green
      case 'deactivating':
        return '#ff9800'; // Orange (transitioning)
      default:
        return '#e0e0e0'; // Gray (inactive)
    }
  };

  // Generate grid cells
  const cells: React.ReactNode[] = [];
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const disabled = isCellDisabled(row, col);
      const cellKey = `${row}-${col}`;
      
      cells.push(
        <button
          key={cellKey}
          onClick={() => handleCellClick(row, col)}
          disabled={disabled || isDeactivating}
          aria-label={`Cell ${row + 1}, ${col + 1}${disabled ? ' (disabled)' : ''}`}
          aria-pressed={isCellActive(row, col)}
          style={{
            width: '60px',
            height: '60px',
            border: disabled ? 'none' : '2px solid #ccc',
            borderRadius: '8px',
            backgroundColor: getCellColor(row, col),
            cursor: disabled || isDeactivating ? 'not-allowed' : 'pointer',
            transition: 'background-color 0.2s, transform 0.1s',
            transform: getCellState(row, col) === 'deactivating' ? 'scale(1.1)' : 'scale(1)',
            visibility: disabled ? 'hidden' : 'visible'
          }}
        />
      );
    }
  }

  return (
    <div>
      {/* Status display */}
      <div style={{ marginBottom: '16px', textAlign: 'center' }}>
        {isDeactivating ? (
          <span style={{ color: '#ff9800', fontWeight: 'bold' }}>
            🔄 Deactivating... ({activeCells.size} remaining)
          </span>
        ) : activeCells.size === 0 ? (
          <span style={{ color: '#666' }}>
            Click cells to activate them
          </span>
        ) : (
          <span style={{ color: '#4caf50' }}>
            ✓ {activeCells.size}/{totalActivatable} cells activated
          </span>
        )}
      </div>

      {/* Grid */}
      <div
        role="grid"
        aria-label="Light grid"
        style={{
          display: 'grid',
          gridTemplateColumns: `repeat(${cols}, 60px)`,
          gap: '8px',
          justifyContent: 'center',
          padding: '16px',
          backgroundColor: '#f5f5f5',
          borderRadius: '12px'
        }}
      >
        {cells}
      </div>

      {/* Controls */}
      <div style={{ marginTop: '16px', textAlign: 'center' }}>
        <button
          onClick={handleReset}
          disabled={isDeactivating || activeCells.size === 0}
          style={{
            padding: '10px 24px',
            backgroundColor: isDeactivating || activeCells.size === 0 ? '#ccc' : '#f44336',
            color: 'white',
            border: 'none',
            borderRadius: '4px',
            cursor: isDeactivating || activeCells.size === 0 ? 'not-allowed' : 'pointer',
            fontSize: '14px'
          }}
        >
          Reset
        </button>
      </div>

      {/* Instructions */}
      <div style={{ marginTop: '16px', fontSize: '14px', color: '#666', textAlign: 'center' }}>
        <p>Click all cells to activate them. When all are active, they will deactivate in reverse order.</p>
      </div>
    </div>
  );
}

/**
 * Demo component with preset configurations.
 */
export function GridLightsDemo() {
  const [gridType, setGridType] = useState<'3x3' | '3x3-masked' | '4x4'>('3x3');
  
  const configs: Record<string, GridConfig> = {
    '3x3': { rows: 3, cols: 3 },
    '3x3-masked': {
      rows: 3,
      cols: 3,
      disabledCells: [[1, 1]] // Center cell disabled
    },
    '4x4': { rows: 4, cols: 4 }
  };

  return (
    <div style={{ padding: '20px', fontFamily: 'system-ui' }}>
      <h2>Grid Lights</h2>
      
      {/* Grid type selector */}
      <div style={{ marginBottom: '20px', display: 'flex', gap: '10px', justifyContent: 'center' }}>
        <button
          onClick={() => setGridType('3x3')}
          style={{
            padding: '8px 16px',
            backgroundColor: gridType === '3x3' ? '#007bff' : '#e0e0e0',
            color: gridType === '3x3' ? 'white' : 'black',
            border: 'none',
            borderRadius: '4px',
            cursor: 'pointer'
          }}
        >
          3×3 Grid
        </button>
        <button
          onClick={() => setGridType('3x3-masked')}
          style={{
            padding: '8px 16px',
            backgroundColor: gridType === '3x3-masked' ? '#007bff' : '#e0e0e0',
            color: gridType === '3x3-masked' ? 'white' : 'black',
            border: 'none',
            borderRadius: '4px',
            cursor: 'pointer'
          }}
        >
          3×3 Masked
        </button>
        <button
          onClick={() => setGridType('4x4')}
          style={{
            padding: '8px 16px',
            backgroundColor: gridType === '4x4' ? '#007bff' : '#e0e0e0',
            color: gridType === '4x4' ? 'white' : 'black',
            border: 'none',
            borderRadius: '4px',
            cursor: 'pointer'
          }}
        >
          4×4 Grid
        </button>
      </div>
      
      {/* Grid component */}
      <GridLights
        key={gridType} // Reset when type changes
        config={configs[gridType]}
        deactivationDelay={400}
        onComplete={() => console.log('All cells deactivated!')}
      />
    </div>
  );
}

export default GridLights;

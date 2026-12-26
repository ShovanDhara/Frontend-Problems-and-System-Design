// React Progress Bars with Concurrency Limit — (Uber) Click to add progress bars, cap concurrent active bars at K, queue extras

import React, { useState, useEffect, useCallback, useRef } from 'react';

/**
 * Represents a progress bar in the system.
 */
interface ProgressBar {
  id: string;
  progress: number;
  status: 'queued' | 'active' | 'completed';
}

/**
 * Props for the ProgressBarManager component.
 */
interface ProgressBarManagerProps {
  /** Maximum number of concurrent active progress bars (default: 3) */
  maxConcurrent?: number;
  /** Progress increment per tick (default: 2) */
  progressIncrement?: number;
  /** Tick interval in ms (default: 50) */
  tickInterval?: number;
}

/**
 * Generates a unique ID for progress bars.
 */
function generateId(): string {
  return `bar_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}

/**
 * Individual progress bar component.
 */
function ProgressBarItem({ bar }: { bar: ProgressBar }) {
  const getStatusColor = () => {
    switch (bar.status) {
      case 'active':
        return '#4caf50';
      case 'completed':
        return '#2196f3';
      case 'queued':
        return '#ff9800';
      default:
        return '#e0e0e0';
    }
  };

  const getStatusText = () => {
    switch (bar.status) {
      case 'active':
        return `${bar.progress}%`;
      case 'completed':
        return '✓ Complete';
      case 'queued':
        return '⏳ Queued';
      default:
        return '';
    }
  };

  return (
    <div
      style={{
        marginBottom: '12px',
        padding: '12px',
        backgroundColor: '#f5f5f5',
        borderRadius: '8px'
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
        <span style={{ fontSize: '14px', color: '#333' }}>
          Progress Bar
        </span>
        <span
          style={{
            fontSize: '14px',
            fontWeight: 500,
            color: getStatusColor()
          }}
        >
          {getStatusText()}
        </span>
      </div>
      
      {/* Progress bar track */}
      <div
        style={{
          height: '20px',
          backgroundColor: '#e0e0e0',
          borderRadius: '10px',
          overflow: 'hidden'
        }}
      >
        {/* Progress bar fill */}
        <div
          style={{
            height: '100%',
            width: `${bar.progress}%`,
            backgroundColor: getStatusColor(),
            borderRadius: '10px',
            transition: 'width 0.1s linear, background-color 0.3s ease'
          }}
        />
      </div>
    </div>
  );
}

/**
 * Progress bar manager component.
 * 
 * Features:
 * - Add new progress bars by clicking a button
 * - Only K bars are active (filling) at once
 * - Extra bars are queued and start when active ones complete
 * - Visual distinction between active, queued, and completed states
 */
export function ProgressBarManager({
  maxConcurrent = 3,
  progressIncrement = 2,
  tickInterval = 50
}: ProgressBarManagerProps) {
  const [bars, setBars] = useState<ProgressBar[]>([]);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  /**
   * Adds a new progress bar to the queue.
   */
  const addProgressBar = useCallback(() => {
    const newBar: ProgressBar = {
      id: generateId(),
      progress: 0,
      status: 'queued'
    };
    
    setBars(prev => [...prev, newBar]);
  }, []);

  /**
   * Main tick function that updates progress bars.
   */
  useEffect(() => {
    // Clear any existing interval
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
    }

    // Start the interval
    intervalRef.current = setInterval(() => {
      setBars(prevBars => {
        // Count currently active bars
        const activeCount = prevBars.filter(b => b.status === 'active').length;
        
        // Find how many more can be activated
        const slotsAvailable = maxConcurrent - activeCount;
        
        // Process bars
        let slotsUsed = 0;
        
        return prevBars.map(bar => {
          // If completed, leave as is
          if (bar.status === 'completed') {
            return bar;
          }
          
          // If active, increment progress
          if (bar.status === 'active') {
            const newProgress = Math.min(100, bar.progress + progressIncrement);
            return {
              ...bar,
              progress: newProgress,
              status: newProgress >= 100 ? 'completed' : 'active'
            };
          }
          
          // If queued and slots available, activate
          if (bar.status === 'queued' && slotsUsed < slotsAvailable) {
            slotsUsed++;
            return {
              ...bar,
              status: 'active'
            };
          }
          
          // Otherwise, keep as is
          return bar;
        });
      });
    }, tickInterval);

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, [maxConcurrent, progressIncrement, tickInterval]);

  /**
   * Resets all progress bars.
   */
  const resetAll = useCallback(() => {
    setBars([]);
  }, []);

  // Calculate statistics
  const stats = {
    total: bars.length,
    active: bars.filter(b => b.status === 'active').length,
    queued: bars.filter(b => b.status === 'queued').length,
    completed: bars.filter(b => b.status === 'completed').length
  };

  return (
    <div style={{ maxWidth: '500px', margin: '0 auto' }}>
      {/* Controls */}
      <div style={{ display: 'flex', gap: '10px', marginBottom: '20px' }}>
        <button
          onClick={addProgressBar}
          style={{
            padding: '12px 24px',
            backgroundColor: '#4caf50',
            color: 'white',
            border: 'none',
            borderRadius: '4px',
            cursor: 'pointer',
            fontSize: '16px',
            flex: 1
          }}
        >
          + Add Progress Bar
        </button>
        <button
          onClick={resetAll}
          disabled={bars.length === 0}
          style={{
            padding: '12px 24px',
            backgroundColor: bars.length === 0 ? '#ccc' : '#f44336',
            color: 'white',
            border: 'none',
            borderRadius: '4px',
            cursor: bars.length === 0 ? 'not-allowed' : 'pointer',
            fontSize: '16px'
          }}
        >
          Reset
        </button>
      </div>

      {/* Stats */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-around',
          marginBottom: '20px',
          padding: '12px',
          backgroundColor: '#f0f0f0',
          borderRadius: '8px'
        }}
      >
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: '24px', fontWeight: 'bold', color: '#333' }}>
            {stats.total}
          </div>
          <div style={{ fontSize: '12px', color: '#666' }}>Total</div>
        </div>
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: '24px', fontWeight: 'bold', color: '#4caf50' }}>
            {stats.active}
          </div>
          <div style={{ fontSize: '12px', color: '#666' }}>Active</div>
        </div>
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: '24px', fontWeight: 'bold', color: '#ff9800' }}>
            {stats.queued}
          </div>
          <div style={{ fontSize: '12px', color: '#666' }}>Queued</div>
        </div>
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: '24px', fontWeight: 'bold', color: '#2196f3' }}>
            {stats.completed}
          </div>
          <div style={{ fontSize: '12px', color: '#666' }}>Done</div>
        </div>
      </div>

      {/* Concurrency indicator */}
      <div style={{ marginBottom: '16px', fontSize: '14px', color: '#666' }}>
        Max concurrent: {maxConcurrent}
      </div>

      {/* Progress bars list */}
      <div>
        {bars.length === 0 ? (
          <div
            style={{
              textAlign: 'center',
              padding: '40px',
              color: '#888',
              backgroundColor: '#f5f5f5',
              borderRadius: '8px'
            }}
          >
            Click the button to add progress bars
          </div>
        ) : (
          bars.map(bar => (
            <ProgressBarItem key={bar.id} bar={bar} />
          ))
        )}
      </div>
    </div>
  );
}

/**
 * Demo component with configurable concurrency.
 */
export function ProgressBarsDemo() {
  const [maxConcurrent, setMaxConcurrent] = useState(3);

  return (
    <div style={{ padding: '20px', fontFamily: 'system-ui' }}>
      <h2>Progress Bars with Concurrency Limit</h2>
      
      {/* Concurrency selector */}
      <div style={{ marginBottom: '20px', textAlign: 'center' }}>
        <label style={{ marginRight: '10px' }}>
          Max concurrent bars:
        </label>
        <select
          value={maxConcurrent}
          onChange={(e) => setMaxConcurrent(Number(e.target.value))}
          style={{
            padding: '8px 12px',
            fontSize: '14px',
            borderRadius: '4px',
            border: '1px solid #ccc'
          }}
        >
          <option value={1}>1</option>
          <option value={2}>2</option>
          <option value={3}>3</option>
          <option value={4}>4</option>
          <option value={5}>5</option>
        </select>
      </div>
      
      <ProgressBarManager
        key={maxConcurrent} // Reset when config changes
        maxConcurrent={maxConcurrent}
      />
    </div>
  );
}

export default ProgressBarManager;

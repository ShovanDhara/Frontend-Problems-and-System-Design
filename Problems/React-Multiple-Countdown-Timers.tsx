// React Multiple Countdown Timers — (Meesho) Manage many countdown timers efficiently with one shared interval

import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';

/**
 * Represents a countdown timer.
 */
interface Timer {
  id: string;
  label: string;
  duration: number; // Total duration in seconds
  remaining: number; // Remaining time in seconds
  status: 'running' | 'paused' | 'completed';
  createdAt: number;
}

/**
 * Props for the TimerManager component.
 */
interface TimerManagerProps {
  /** Callback when a timer completes */
  onTimerComplete?: (timer: Timer) => void;
}

/**
 * Formats seconds to MM:SS or HH:MM:SS format.
 */
function formatTime(seconds: number): string {
  if (seconds < 0) seconds = 0;
  
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  
  if (hours > 0) {
    return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  }
  
  return `${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}

/**
 * Generates a unique timer ID.
 */
function generateTimerId(): string {
  return `timer_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}

/**
 * Individual timer display component.
 */
interface TimerItemProps {
  timer: Timer;
  onPause: (id: string) => void;
  onResume: (id: string) => void;
  onReset: (id: string) => void;
  onDelete: (id: string) => void;
}

function TimerItem({ timer, onPause, onResume, onReset, onDelete }: TimerItemProps) {
  const progress = ((timer.duration - timer.remaining) / timer.duration) * 100;
  
  const getStatusColor = () => {
    switch (timer.status) {
      case 'running':
        return '#4caf50';
      case 'paused':
        return '#ff9800';
      case 'completed':
        return '#2196f3';
    }
  };

  return (
    <div
      style={{
        padding: '16px',
        marginBottom: '12px',
        backgroundColor: 'white',
        borderRadius: '8px',
        boxShadow: '0 2px 4px rgba(0,0,0,0.1)'
      }}
    >
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
        <div>
          <div style={{ fontWeight: 'bold', fontSize: '16px' }}>{timer.label}</div>
          <div style={{ fontSize: '12px', color: '#666' }}>
            Total: {formatTime(timer.duration)}
          </div>
        </div>
        <span
          style={{
            padding: '4px 8px',
            borderRadius: '12px',
            fontSize: '12px',
            backgroundColor: getStatusColor(),
            color: 'white',
            textTransform: 'capitalize'
          }}
        >
          {timer.status}
        </span>
      </div>
      
      {/* Time display */}
      <div
        style={{
          fontSize: '36px',
          fontWeight: 'bold',
          fontFamily: 'monospace',
          textAlign: 'center',
          marginBottom: '12px',
          color: timer.status === 'completed' ? '#2196f3' : '#333'
        }}
      >
        {formatTime(timer.remaining)}
      </div>
      
      {/* Progress bar */}
      <div
        style={{
          height: '6px',
          backgroundColor: '#e0e0e0',
          borderRadius: '3px',
          marginBottom: '16px',
          overflow: 'hidden'
        }}
      >
        <div
          style={{
            height: '100%',
            width: `${progress}%`,
            backgroundColor: getStatusColor(),
            borderRadius: '3px',
            transition: 'width 0.5s linear'
          }}
        />
      </div>
      
      {/* Controls */}
      <div style={{ display: 'flex', gap: '8px', justifyContent: 'center' }}>
        {timer.status === 'running' && (
          <button
            onClick={() => onPause(timer.id)}
            style={{
              padding: '8px 16px',
              backgroundColor: '#ff9800',
              color: 'white',
              border: 'none',
              borderRadius: '4px',
              cursor: 'pointer'
            }}
          >
            ⏸️ Pause
          </button>
        )}
        
        {timer.status === 'paused' && (
          <button
            onClick={() => onResume(timer.id)}
            style={{
              padding: '8px 16px',
              backgroundColor: '#4caf50',
              color: 'white',
              border: 'none',
              borderRadius: '4px',
              cursor: 'pointer'
            }}
          >
            ▶️ Resume
          </button>
        )}
        
        <button
          onClick={() => onReset(timer.id)}
          style={{
            padding: '8px 16px',
            backgroundColor: '#2196f3',
            color: 'white',
            border: 'none',
            borderRadius: '4px',
            cursor: 'pointer'
          }}
        >
          🔄 Reset
        </button>
        
        <button
          onClick={() => onDelete(timer.id)}
          style={{
            padding: '8px 16px',
            backgroundColor: '#f44336',
            color: 'white',
            border: 'none',
            borderRadius: '4px',
            cursor: 'pointer'
          }}
        >
          🗑️ Delete
        </button>
      </div>
    </div>
  );
}

/**
 * Timer manager component with shared interval.
 * 
 * Features:
 * - Single shared interval for all timers (efficient)
 * - Add multiple independent timers
 * - Pause, resume, reset individual timers
 * - Completion callback
 * - Automatic cleanup when all timers complete
 */
export function TimerManager({ onTimerComplete }: TimerManagerProps) {
  const [timers, setTimers] = useState<Timer[]>([]);
  const [newTimerLabel, setNewTimerLabel] = useState('');
  const [newTimerMinutes, setNewTimerMinutes] = useState(5);
  const [newTimerSeconds, setNewTimerSeconds] = useState(0);
  
  // Single shared interval reference
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  /**
   * Checks if any timer is running.
   */
  const hasRunningTimers = useMemo(() => {
    return timers.some(t => t.status === 'running');
  }, [timers]);

  /**
   * Main tick function - updates all running timers.
   */
  useEffect(() => {
    // Clear existing interval
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }

    // Only start interval if there are running timers
    if (!hasRunningTimers) {
      return;
    }

    intervalRef.current = setInterval(() => {
      setTimers(prevTimers => {
        return prevTimers.map(timer => {
          if (timer.status !== 'running') {
            return timer;
          }

          const newRemaining = timer.remaining - 1;

          if (newRemaining <= 0) {
            // Timer completed
            onTimerComplete?.(timer);
            return { ...timer, remaining: 0, status: 'completed' };
          }

          return { ...timer, remaining: newRemaining };
        });
      });
    }, 1000);

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, [hasRunningTimers, onTimerComplete]);

  /**
   * Adds a new timer.
   */
  const addTimer = useCallback(() => {
    const totalSeconds = newTimerMinutes * 60 + newTimerSeconds;
    if (totalSeconds <= 0) return;

    const newTimer: Timer = {
      id: generateTimerId(),
      label: newTimerLabel || `Timer ${timers.length + 1}`,
      duration: totalSeconds,
      remaining: totalSeconds,
      status: 'running',
      createdAt: Date.now()
    };

    setTimers(prev => [...prev, newTimer]);
    setNewTimerLabel('');
  }, [newTimerLabel, newTimerMinutes, newTimerSeconds, timers.length]);

  /**
   * Pauses a timer.
   */
  const pauseTimer = useCallback((id: string) => {
    setTimers(prev =>
      prev.map(timer =>
        timer.id === id && timer.status === 'running'
          ? { ...timer, status: 'paused' }
          : timer
      )
    );
  }, []);

  /**
   * Resumes a paused timer.
   */
  const resumeTimer = useCallback((id: string) => {
    setTimers(prev =>
      prev.map(timer =>
        timer.id === id && timer.status === 'paused'
          ? { ...timer, status: 'running' }
          : timer
      )
    );
  }, []);

  /**
   * Resets a timer to its original duration.
   */
  const resetTimer = useCallback((id: string) => {
    setTimers(prev =>
      prev.map(timer =>
        timer.id === id
          ? { ...timer, remaining: timer.duration, status: 'running' }
          : timer
      )
    );
  }, []);

  /**
   * Deletes a timer.
   */
  const deleteTimer = useCallback((id: string) => {
    setTimers(prev => prev.filter(timer => timer.id !== id));
  }, []);

  /**
   * Pauses all running timers.
   */
  const pauseAll = useCallback(() => {
    setTimers(prev =>
      prev.map(timer =>
        timer.status === 'running' ? { ...timer, status: 'paused' } : timer
      )
    );
  }, []);

  /**
   * Resumes all paused timers.
   */
  const resumeAll = useCallback(() => {
    setTimers(prev =>
      prev.map(timer =>
        timer.status === 'paused' ? { ...timer, status: 'running' } : timer
      )
    );
  }, []);

  /**
   * Clears all timers.
   */
  const clearAll = useCallback(() => {
    setTimers([]);
  }, []);

  // Calculate statistics
  const stats = {
    total: timers.length,
    running: timers.filter(t => t.status === 'running').length,
    paused: timers.filter(t => t.status === 'paused').length,
    completed: timers.filter(t => t.status === 'completed').length
  };

  return (
    <div style={{ maxWidth: '500px', margin: '0 auto' }}>
      {/* Add timer form */}
      <div
        style={{
          padding: '20px',
          marginBottom: '20px',
          backgroundColor: 'white',
          borderRadius: '8px',
          boxShadow: '0 2px 4px rgba(0,0,0,0.1)'
        }}
      >
        <h3 style={{ margin: '0 0 16px 0' }}>Add New Timer</h3>
        
        <div style={{ marginBottom: '12px' }}>
          <label style={{ display: 'block', marginBottom: '4px', fontSize: '14px', color: '#666' }}>
            Label
          </label>
          <input
            type="text"
            value={newTimerLabel}
            onChange={(e) => setNewTimerLabel(e.target.value)}
            placeholder="Timer name..."
            style={{
              width: '100%',
              padding: '8px 12px',
              fontSize: '14px',
              border: '1px solid #ccc',
              borderRadius: '4px'
            }}
          />
        </div>
        
        <div style={{ display: 'flex', gap: '12px', marginBottom: '16px' }}>
          <div style={{ flex: 1 }}>
            <label style={{ display: 'block', marginBottom: '4px', fontSize: '14px', color: '#666' }}>
              Minutes
            </label>
            <input
              type="number"
              min={0}
              max={99}
              value={newTimerMinutes}
              onChange={(e) => setNewTimerMinutes(parseInt(e.target.value) || 0)}
              style={{
                width: '100%',
                padding: '8px 12px',
                fontSize: '14px',
                border: '1px solid #ccc',
                borderRadius: '4px'
              }}
            />
          </div>
          <div style={{ flex: 1 }}>
            <label style={{ display: 'block', marginBottom: '4px', fontSize: '14px', color: '#666' }}>
              Seconds
            </label>
            <input
              type="number"
              min={0}
              max={59}
              value={newTimerSeconds}
              onChange={(e) => setNewTimerSeconds(parseInt(e.target.value) || 0)}
              style={{
                width: '100%',
                padding: '8px 12px',
                fontSize: '14px',
                border: '1px solid #ccc',
                borderRadius: '4px'
              }}
            />
          </div>
        </div>
        
        <button
          onClick={addTimer}
          disabled={newTimerMinutes * 60 + newTimerSeconds <= 0}
          style={{
            width: '100%',
            padding: '12px',
            backgroundColor: newTimerMinutes * 60 + newTimerSeconds > 0 ? '#4caf50' : '#ccc',
            color: 'white',
            border: 'none',
            borderRadius: '4px',
            cursor: newTimerMinutes * 60 + newTimerSeconds > 0 ? 'pointer' : 'not-allowed',
            fontSize: '16px'
          }}
        >
          + Add Timer
        </button>
      </div>

      {/* Stats and bulk controls */}
      {timers.length > 0 && (
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            marginBottom: '16px',
            padding: '12px 16px',
            backgroundColor: '#f5f5f5',
            borderRadius: '8px'
          }}
        >
          <div style={{ fontSize: '14px', color: '#666' }}>
            {stats.running} running, {stats.paused} paused, {stats.completed} completed
          </div>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              onClick={pauseAll}
              disabled={stats.running === 0}
              style={{
                padding: '6px 12px',
                fontSize: '12px',
                backgroundColor: stats.running > 0 ? '#ff9800' : '#ccc',
                color: 'white',
                border: 'none',
                borderRadius: '4px',
                cursor: stats.running > 0 ? 'pointer' : 'not-allowed'
              }}
            >
              Pause All
            </button>
            <button
              onClick={resumeAll}
              disabled={stats.paused === 0}
              style={{
                padding: '6px 12px',
                fontSize: '12px',
                backgroundColor: stats.paused > 0 ? '#4caf50' : '#ccc',
                color: 'white',
                border: 'none',
                borderRadius: '4px',
                cursor: stats.paused > 0 ? 'pointer' : 'not-allowed'
              }}
            >
              Resume All
            </button>
            <button
              onClick={clearAll}
              style={{
                padding: '6px 12px',
                fontSize: '12px',
                backgroundColor: '#f44336',
                color: 'white',
                border: 'none',
                borderRadius: '4px',
                cursor: 'pointer'
              }}
            >
              Clear All
            </button>
          </div>
        </div>
      )}

      {/* Timer list */}
      <div>
        {timers.length === 0 ? (
          <div
            style={{
              textAlign: 'center',
              padding: '40px',
              color: '#888',
              backgroundColor: '#f5f5f5',
              borderRadius: '8px'
            }}
          >
            No timers yet. Add one above!
          </div>
        ) : (
          timers.map(timer => (
            <TimerItem
              key={timer.id}
              timer={timer}
              onPause={pauseTimer}
              onResume={resumeTimer}
              onReset={resetTimer}
              onDelete={deleteTimer}
            />
          ))
        )}
      </div>
    </div>
  );
}

/**
 * Demo component.
 */
export function TimerManagerDemo() {
  const handleTimerComplete = (timer: Timer) => {
    console.log(`Timer "${timer.label}" completed!`);
    // Could play a sound or show a notification here
  };

  return (
    <div style={{ padding: '20px', backgroundColor: '#f0f0f0', minHeight: '100vh', fontFamily: 'system-ui' }}>
      <h1 style={{ textAlign: 'center', marginBottom: '24px' }}>Multiple Countdown Timers</h1>
      <p style={{ textAlign: 'center', color: '#666', marginBottom: '24px' }}>
        Efficiently manages multiple timers with a single shared interval
      </p>
      <TimerManager onTimerComplete={handleTimerComplete} />
    </div>
  );
}

export default TimerManager;

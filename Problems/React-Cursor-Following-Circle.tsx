// React Cursor Following Circle — (Swiggy) Cursor-following circle with click mode and useRef DOM transform optimization

import React, { useState, useEffect, useRef, useCallback } from 'react';

/**
 * Props for the CursorFollower component.
 */
interface CursorFollowerProps {
  /** Circle diameter in pixels (default: 40) */
  size?: number;
  /** Circle color (default: '#007bff') */
  color?: string;
  /** Smoothing factor for movement (0-1, higher = smoother, default: 0.15) */
  smoothing?: number;
  /** Whether click mode is enabled by default */
  clickModeDefault?: boolean;
}

/**
 * Position type.
 */
interface Position {
  x: number;
  y: number;
}

/**
 * Cursor-following circle component.
 * 
 * Features:
 * - Smooth following animation using requestAnimationFrame
 * - Direct DOM manipulation via useRef for optimal performance
 * - Click mode: circle follows clicks instead of cursor
 * - Configurable size, color, and smoothing
 */
export function CursorFollower({
  size = 40,
  color = '#007bff',
  smoothing = 0.15,
  clickModeDefault = false
}: CursorFollowerProps) {
  const [clickMode, setClickMode] = useState(clickModeDefault);
  const [isVisible, setIsVisible] = useState(false);
  
  // Refs for direct DOM manipulation (avoids React re-renders)
  const circleRef = useRef<HTMLDivElement>(null);
  const targetPos = useRef<Position>({ x: 0, y: 0 });
  const currentPos = useRef<Position>({ x: 0, y: 0 });
  const animationFrameId = useRef<number | null>(null);

  /**
   * Updates the circle position directly on the DOM element.
   * This is more performant than using state for continuous animations.
   */
  const updateCirclePosition = useCallback(() => {
    if (!circleRef.current) return;
    
    // Smooth interpolation toward target
    currentPos.current.x += (targetPos.current.x - currentPos.current.x) * smoothing;
    currentPos.current.y += (targetPos.current.y - currentPos.current.y) * smoothing;
    
    // Apply transform directly to DOM (avoiding React state updates)
    circleRef.current.style.transform = 
      `translate(${currentPos.current.x - size / 2}px, ${currentPos.current.y - size / 2}px)`;
    
    // Continue animation loop
    animationFrameId.current = requestAnimationFrame(updateCirclePosition);
  }, [smoothing, size]);

  /**
   * Handles mouse move events.
   */
  const handleMouseMove = useCallback((e: MouseEvent) => {
    if (!clickMode) {
      targetPos.current = { x: e.clientX, y: e.clientY };
      setIsVisible(true);
    }
  }, [clickMode]);

  /**
   * Handles click events (for click mode).
   */
  const handleClick = useCallback((e: MouseEvent) => {
    if (clickMode) {
      targetPos.current = { x: e.clientX, y: e.clientY };
      setIsVisible(true);
    }
  }, [clickMode]);

  /**
   * Handles mouse leave events.
   */
  const handleMouseLeave = useCallback(() => {
    if (!clickMode) {
      setIsVisible(false);
    }
  }, [clickMode]);

  // Set up event listeners and animation loop
  useEffect(() => {
    // Start animation loop
    animationFrameId.current = requestAnimationFrame(updateCirclePosition);
    
    // Add event listeners
    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('click', handleClick);
    document.addEventListener('mouseleave', handleMouseLeave);
    
    return () => {
      // Clean up animation frame
      if (animationFrameId.current) {
        cancelAnimationFrame(animationFrameId.current);
      }
      
      // Remove event listeners
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('click', handleClick);
      document.removeEventListener('mouseleave', handleMouseLeave);
    };
  }, [updateCirclePosition, handleMouseMove, handleClick, handleMouseLeave]);

  /**
   * Toggles between click mode and follow mode.
   */
  const toggleMode = () => {
    setClickMode(prev => !prev);
  };

  return (
    <>
      {/* The following circle */}
      <div
        ref={circleRef}
        style={{
          position: 'fixed',
          top: 0,
          left: 0,
          width: `${size}px`,
          height: `${size}px`,
          borderRadius: '50%',
          backgroundColor: color,
          pointerEvents: 'none', // Don't interfere with mouse events
          opacity: isVisible ? 0.6 : 0,
          transition: 'opacity 0.3s ease',
          zIndex: 9999,
          mixBlendMode: 'difference' // Creates cool effect on different backgrounds
        }}
        aria-hidden="true"
      />

      {/* Controls */}
      <div
        style={{
          position: 'fixed',
          top: '20px',
          right: '20px',
          padding: '16px',
          backgroundColor: 'white',
          borderRadius: '8px',
          boxShadow: '0 2px 10px rgba(0,0,0,0.1)',
          zIndex: 10000
        }}
      >
        <div style={{ marginBottom: '12px', fontWeight: 'bold' }}>
          Cursor Follower
        </div>
        
        <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}>
          <input
            type="checkbox"
            checked={clickMode}
            onChange={toggleMode}
          />
          <span>Click Mode</span>
        </label>
        
        <div style={{ marginTop: '8px', fontSize: '12px', color: '#666' }}>
          {clickMode
            ? 'Click anywhere to move the circle'
            : 'Circle follows your cursor'}
        </div>
      </div>
    </>
  );
}

/**
 * Alternative implementation using CSS transitions.
 * Simpler but less smooth for rapid movements.
 */
export function CursorFollowerCSS({
  size = 40,
  color = '#007bff'
}: Omit<CursorFollowerProps, 'smoothing'>) {
  const [position, setPosition] = useState<Position>({ x: 0, y: 0 });
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      setPosition({ x: e.clientX, y: e.clientY });
      setIsVisible(true);
    };

    const handleMouseLeave = () => {
      setIsVisible(false);
    };

    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseleave', handleMouseLeave);

    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseleave', handleMouseLeave);
    };
  }, []);

  return (
    <div
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        width: `${size}px`,
        height: `${size}px`,
        borderRadius: '50%',
        backgroundColor: color,
        pointerEvents: 'none',
        opacity: isVisible ? 0.6 : 0,
        transform: `translate(${position.x - size / 2}px, ${position.y - size / 2}px)`,
        transition: 'transform 0.1s ease-out, opacity 0.3s ease',
        zIndex: 9999
      }}
      aria-hidden="true"
    />
  );
}

/**
 * Trail effect - multiple circles that follow with delay.
 */
export function CursorTrail({
  trailLength = 10,
  size = 20,
  color = '#007bff'
}: {
  trailLength?: number;
  size?: number;
  color?: string;
}) {
  const [positions, setPositions] = useState<Position[]>(
    Array(trailLength).fill({ x: 0, y: 0 })
  );
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      setPositions(prev => {
        const newPositions = [...prev];
        // Shift positions and add new one at the start
        for (let i = newPositions.length - 1; i > 0; i--) {
          newPositions[i] = newPositions[i - 1];
        }
        newPositions[0] = { x: e.clientX, y: e.clientY };
        return newPositions;
      });
      setIsVisible(true);
    };

    const handleMouseLeave = () => {
      setIsVisible(false);
    };

    document.addEventListener('mousemove', handleMouseMove);
    document.addEventListener('mouseleave', handleMouseLeave);

    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseleave', handleMouseLeave);
    };
  }, []);

  return (
    <>
      {positions.map((pos, index) => {
        const scale = 1 - (index / trailLength) * 0.8;
        const opacity = isVisible ? (1 - index / trailLength) * 0.5 : 0;
        
        return (
          <div
            key={index}
            style={{
              position: 'fixed',
              top: 0,
              left: 0,
              width: `${size * scale}px`,
              height: `${size * scale}px`,
              borderRadius: '50%',
              backgroundColor: color,
              pointerEvents: 'none',
              opacity,
              transform: `translate(${pos.x - (size * scale) / 2}px, ${pos.y - (size * scale) / 2}px)`,
              transition: 'opacity 0.3s ease',
              zIndex: 9999 - index
            }}
            aria-hidden="true"
          />
        );
      })}
    </>
  );
}

/**
 * Demo component.
 */
export function CursorFollowerDemo() {
  const [effect, setEffect] = useState<'single' | 'css' | 'trail'>('single');

  return (
    <div
      style={{
        minHeight: '100vh',
        padding: '20px',
        fontFamily: 'system-ui',
        background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)'
      }}
    >
      <div
        style={{
          position: 'fixed',
          top: '20px',
          left: '20px',
          padding: '16px',
          backgroundColor: 'white',
          borderRadius: '8px',
          boxShadow: '0 2px 10px rgba(0,0,0,0.1)',
          zIndex: 10000
        }}
      >
        <div style={{ marginBottom: '12px', fontWeight: 'bold' }}>
          Effect Type
        </div>
        
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {(['single', 'css', 'trail'] as const).map(type => (
            <label key={type} style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer' }}>
              <input
                type="radio"
                name="effect"
                checked={effect === type}
                onChange={() => setEffect(type)}
              />
              <span style={{ textTransform: 'capitalize' }}>{type}</span>
            </label>
          ))}
        </div>
      </div>

      {/* Render selected effect */}
      {effect === 'single' && <CursorFollower color="#ffffff" />}
      {effect === 'css' && <CursorFollowerCSS color="#ffffff" />}
      {effect === 'trail' && <CursorTrail color="#ffffff" />}

      {/* Content to interact with */}
      <div
        style={{
          maxWidth: '600px',
          margin: '100px auto',
          padding: '40px',
          backgroundColor: 'white',
          borderRadius: '16px',
          boxShadow: '0 10px 40px rgba(0,0,0,0.2)'
        }}
      >
        <h1 style={{ margin: '0 0 16px 0' }}>Cursor Following Circle</h1>
        <p style={{ color: '#666', lineHeight: 1.6 }}>
          Move your cursor around to see the following effect. 
          Try different effect types using the controls above.
          The circle uses direct DOM manipulation via useRef for optimal performance.
        </p>
        
        <button
          style={{
            marginTop: '20px',
            padding: '12px 24px',
            backgroundColor: '#764ba2',
            color: 'white',
            border: 'none',
            borderRadius: '8px',
            cursor: 'pointer',
            fontSize: '16px'
          }}
        >
          Hover over me!
        </button>
      </div>
    </div>
  );
}

export default CursorFollower;

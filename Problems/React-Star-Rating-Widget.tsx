// React Star Rating Widget — (Amazon) Hover preview, click selection, keyboard arrow navigation, half-star mode

import React, { useState, useCallback, useRef } from 'react';

/**
 * Props for the StarRating component.
 */
interface StarRatingProps {
  /** Maximum number of stars (default: 5) */
  maxStars?: number;
  /** Current rating value */
  value?: number;
  /** Callback when rating changes */
  onChange?: (rating: number) => void;
  /** Whether to allow half-star ratings (default: false) */
  allowHalf?: boolean;
  /** Whether the rating is read-only (default: false) */
  readOnly?: boolean;
  /** Size of stars in pixels (default: 32) */
  size?: number;
  /** Color of filled stars (default: '#ffc107') */
  activeColor?: string;
  /** Color of empty stars (default: '#e0e0e0') */
  inactiveColor?: string;
  /** Accessible label */
  'aria-label'?: string;
}

/**
 * Individual star component.
 */
interface StarProps {
  filled: 'full' | 'half' | 'empty';
  size: number;
  activeColor: string;
  inactiveColor: string;
  onClick?: (isLeftHalf: boolean) => void;
  onHover?: (isLeftHalf: boolean) => void;
  onMouseLeave?: () => void;
  allowHalf: boolean;
}

/**
 * Star SVG component with half-fill support.
 */
function Star({
  filled,
  size,
  activeColor,
  inactiveColor,
  onClick,
  onHover,
  onMouseLeave,
  allowHalf
}: StarProps) {
  const handleMouseMove = useCallback((e: React.MouseEvent<SVGSVGElement>) => {
    if (!onHover) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const isLeftHalf = e.clientX - rect.left < rect.width / 2;
    onHover(isLeftHalf);
  }, [onHover]);

  const handleClick = useCallback((e: React.MouseEvent<SVGSVGElement>) => {
    if (!onClick) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const isLeftHalf = e.clientX - rect.left < rect.width / 2;
    onClick(isLeftHalf);
  }, [onClick]);

  // Unique ID for gradient (needed for half-fill)
  const gradientId = useRef(`star-gradient-${Math.random().toString(36).substr(2, 9)}`);

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      style={{ cursor: onClick ? 'pointer' : 'default' }}
      onMouseMove={allowHalf ? handleMouseMove : undefined}
      onMouseEnter={!allowHalf && onHover ? () => onHover(false) : undefined}
      onMouseLeave={onMouseLeave}
      onClick={handleClick}
      role="presentation"
    >
      {/* Define gradient for half-fill */}
      {allowHalf && filled === 'half' && (
        <defs>
          <linearGradient id={gradientId.current}>
            <stop offset="50%" stopColor={activeColor} />
            <stop offset="50%" stopColor={inactiveColor} />
          </linearGradient>
        </defs>
      )}
      
      {/* Star path */}
      <path
        d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"
        fill={
          filled === 'full'
            ? activeColor
            : filled === 'half'
            ? `url(#${gradientId.current})`
            : inactiveColor
        }
        stroke={activeColor}
        strokeWidth="1"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * Star rating widget component.
 * 
 * Features:
 * - Hover preview showing potential rating
 * - Click to select rating
 * - Keyboard navigation with arrow keys
 * - Optional half-star precision
 * - Fully accessible with ARIA attributes
 */
export function StarRating({
  maxStars = 5,
  value = 0,
  onChange,
  allowHalf = false,
  readOnly = false,
  size = 32,
  activeColor = '#ffc107',
  inactiveColor = '#e0e0e0',
  'aria-label': ariaLabel = 'Rating'
}: StarRatingProps) {
  const [hoverValue, setHoverValue] = useState<number | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // The displayed rating (hover takes precedence)
  const displayValue = hoverValue ?? value;

  /**
   * Handles star hover.
   */
  const handleStarHover = useCallback((starIndex: number, isLeftHalf: boolean) => {
    if (readOnly) return;
    
    const newValue = allowHalf && isLeftHalf
      ? starIndex + 0.5
      : starIndex + 1;
    
    setHoverValue(newValue);
  }, [readOnly, allowHalf]);

  /**
   * Handles star click.
   */
  const handleStarClick = useCallback((starIndex: number, isLeftHalf: boolean) => {
    if (readOnly || !onChange) return;
    
    const newValue = allowHalf && isLeftHalf
      ? starIndex + 0.5
      : starIndex + 1;
    
    // Allow clicking the same value to clear (toggle off)
    onChange(newValue === value ? 0 : newValue);
  }, [readOnly, onChange, allowHalf, value]);

  /**
   * Handles mouse leave from container.
   */
  const handleMouseLeave = useCallback(() => {
    setHoverValue(null);
  }, []);

  /**
   * Handles keyboard navigation.
   */
  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (readOnly || !onChange) return;

    const step = allowHalf ? 0.5 : 1;
    let newValue = value;

    switch (e.key) {
      case 'ArrowRight':
      case 'ArrowUp':
        e.preventDefault();
        newValue = Math.min(maxStars, value + step);
        break;
      case 'ArrowLeft':
      case 'ArrowDown':
        e.preventDefault();
        newValue = Math.max(0, value - step);
        break;
      case 'Home':
        e.preventDefault();
        newValue = 0;
        break;
      case 'End':
        e.preventDefault();
        newValue = maxStars;
        break;
      default:
        return;
    }

    onChange(newValue);
  }, [readOnly, onChange, allowHalf, value, maxStars]);

  /**
   * Gets the fill state for a star at a given index.
   */
  const getStarFill = (index: number): 'full' | 'half' | 'empty' => {
    if (displayValue >= index + 1) {
      return 'full';
    }
    if (displayValue >= index + 0.5) {
      return 'half';
    }
    return 'empty';
  };

  // Build stars array
  const stars = Array.from({ length: maxStars }, (_, i) => i);

  return (
    <div
      ref={containerRef}
      role="slider"
      aria-label={ariaLabel}
      aria-valuenow={value}
      aria-valuemin={0}
      aria-valuemax={maxStars}
      aria-valuetext={`${value} out of ${maxStars} stars`}
      tabIndex={readOnly ? -1 : 0}
      onKeyDown={handleKeyDown}
      onMouseLeave={handleMouseLeave}
      style={{
        display: 'inline-flex',
        gap: '4px',
        outline: 'none',
        padding: '4px',
        borderRadius: '4px'
      }}
      onFocus={(e) => {
        if (!readOnly) {
          e.currentTarget.style.boxShadow = '0 0 0 2px rgba(0,123,255,0.5)';
        }
      }}
      onBlur={(e) => {
        e.currentTarget.style.boxShadow = 'none';
      }}
    >
      {stars.map((index) => (
        <Star
          key={index}
          filled={getStarFill(index)}
          size={size}
          activeColor={activeColor}
          inactiveColor={inactiveColor}
          onClick={readOnly ? undefined : (isLeftHalf) => handleStarClick(index, isLeftHalf)}
          onHover={readOnly ? undefined : (isLeftHalf) => handleStarHover(index, isLeftHalf)}
          onMouseLeave={readOnly ? undefined : handleMouseLeave}
          allowHalf={allowHalf}
        />
      ))}
    </div>
  );
}

/**
 * Displays a rating in text form.
 */
export function RatingDisplay({
  value,
  maxStars = 5
}: {
  value: number;
  maxStars?: number;
}) {
  return (
    <span>
      {value.toFixed(allowHalfStars(value) ? 1 : 0)} / {maxStars}
    </span>
  );
}

function allowHalfStars(value: number): boolean {
  return value % 1 !== 0;
}

/**
 * Demo component showing different configurations.
 */
export function StarRatingDemo() {
  const [rating1, setRating1] = useState(0);
  const [rating2, setRating2] = useState(2.5);
  const [rating3, setRating3] = useState(4);

  return (
    <div style={{ padding: '20px', fontFamily: 'system-ui' }}>
      <h2>Star Rating Widget</h2>
      
      {/* Basic rating */}
      <div style={{ marginBottom: '32px' }}>
        <h3>Basic Rating</h3>
        <StarRating
          value={rating1}
          onChange={setRating1}
          aria-label="Product rating"
        />
        <div style={{ marginTop: '8px', color: '#666' }}>
          Selected: {rating1} / 5
        </div>
      </div>
      
      {/* Half-star rating */}
      <div style={{ marginBottom: '32px' }}>
        <h3>Half-Star Rating</h3>
        <StarRating
          value={rating2}
          onChange={setRating2}
          allowHalf={true}
          aria-label="Service rating"
        />
        <div style={{ marginTop: '8px', color: '#666' }}>
          Selected: {rating2} / 5
        </div>
      </div>
      
      {/* Custom styled rating */}
      <div style={{ marginBottom: '32px' }}>
        <h3>Custom Styled (10 stars)</h3>
        <StarRating
          maxStars={10}
          value={rating3}
          onChange={setRating3}
          size={24}
          activeColor="#e91e63"
          inactiveColor="#f8bbd0"
          aria-label="Custom rating"
        />
        <div style={{ marginTop: '8px', color: '#666' }}>
          Selected: {rating3} / 10
        </div>
      </div>
      
      {/* Read-only rating */}
      <div style={{ marginBottom: '32px' }}>
        <h3>Read-Only Display</h3>
        <StarRating
          value={4.5}
          allowHalf={true}
          readOnly={true}
          aria-label="Average rating"
        />
        <div style={{ marginTop: '8px', color: '#666' }}>
          Average: 4.5 / 5 (read-only)
        </div>
      </div>
      
      {/* Keyboard instructions */}
      <div style={{ marginTop: '32px', padding: '16px', backgroundColor: '#f5f5f5', borderRadius: '8px' }}>
        <h4 style={{ margin: '0 0 8px 0' }}>Keyboard Navigation</h4>
        <ul style={{ margin: 0, paddingLeft: '20px', color: '#666', fontSize: '14px' }}>
          <li>Arrow Right/Up: Increase rating</li>
          <li>Arrow Left/Down: Decrease rating</li>
          <li>Home: Reset to 0</li>
          <li>End: Set to maximum</li>
        </ul>
      </div>
    </div>
  );
}

export default StarRating;

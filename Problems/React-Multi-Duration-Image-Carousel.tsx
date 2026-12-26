// React Multi-Duration Image Carousel — (Airbnb/DoorDash) Per-slide custom durations, countdown, pause on hover/focus, stop on last, persisted likes

import React, { useState, useEffect, useRef, useCallback } from 'react';

/**
 * Represents a slide in the carousel.
 */
interface CarouselSlide {
  id: string;
  imageUrl: string;
  title?: string;
  duration: number; // Duration in seconds for this slide
}

/**
 * Props for the Carousel component.
 */
interface CarouselProps {
  slides: CarouselSlide[];
  /** Whether to loop back to start (default: true) */
  loop?: boolean;
  /** Whether to auto-play (default: true) */
  autoPlay?: boolean;
  /** Storage key for persisting likes */
  storageKey?: string;
}

/**
 * Multi-duration image carousel with per-slide timing and likes.
 * 
 * Features:
 * - Each slide has its own display duration
 * - Live countdown indicator
 * - Pause on hover or keyboard focus
 * - Stops cleanly on last slide (or loops)
 * - Persisted likes using localStorage
 */
export function ImageCarousel({
  slides,
  loop = true,
  autoPlay = true,
  storageKey = 'carousel-likes'
}: CarouselProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(!autoPlay);
  const [countdown, setCountdown] = useState(slides[0]?.duration ?? 0);
  const [likes, setLikes] = useState<Set<string>>(() => {
    // Load persisted likes from localStorage
    if (typeof window !== 'undefined') {
      try {
        const stored = localStorage.getItem(storageKey);
        return stored ? new Set(JSON.parse(stored)) : new Set();
      } catch {
        return new Set();
      }
    }
    return new Set();
  });

  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  
  const currentSlide = slides[currentIndex];
  const isLastSlide = currentIndex === slides.length - 1;

  // Persist likes to localStorage
  useEffect(() => {
    if (typeof window !== 'undefined') {
      localStorage.setItem(storageKey, JSON.stringify(Array.from(likes)));
    }
  }, [likes, storageKey]);

  // Handle countdown and auto-advance
  useEffect(() => {
    if (isPaused || !currentSlide) {
      return;
    }

    // Clear any existing interval
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
    }

    // Reset countdown for current slide
    setCountdown(currentSlide.duration);

    // Start countdown interval
    intervalRef.current = setInterval(() => {
      setCountdown(prev => {
        if (prev <= 1) {
          // Time's up - advance to next slide
          if (isLastSlide && !loop) {
            // Stop at last slide
            setIsPaused(true);
            clearInterval(intervalRef.current!);
            return 0;
          }
          
          // Advance to next slide (or loop to first)
          setCurrentIndex(prevIndex => (prevIndex + 1) % slides.length);
          return currentSlide.duration;
        }
        return prev - 1;
      });
    }, 1000);

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, [currentIndex, isPaused, currentSlide, slides.length, isLastSlide, loop]);

  // Handle pause on hover
  const handleMouseEnter = useCallback(() => {
    setIsPaused(true);
  }, []);

  const handleMouseLeave = useCallback(() => {
    if (autoPlay) {
      setIsPaused(false);
    }
  }, [autoPlay]);

  // Handle pause on focus (keyboard navigation)
  const handleFocus = useCallback(() => {
    setIsPaused(true);
  }, []);

  const handleBlur = useCallback((e: React.FocusEvent) => {
    // Only resume if focus is leaving the carousel entirely
    if (!containerRef.current?.contains(e.relatedTarget as Node)) {
      if (autoPlay) {
        setIsPaused(false);
      }
    }
  }, [autoPlay]);

  // Navigation handlers
  const goToPrevious = useCallback(() => {
    setCurrentIndex(prev => (prev - 1 + slides.length) % slides.length);
  }, [slides.length]);

  const goToNext = useCallback(() => {
    setCurrentIndex(prev => (prev + 1) % slides.length);
  }, [slides.length]);

  const goToSlide = useCallback((index: number) => {
    setCurrentIndex(index);
  }, []);

  // Like toggle
  const toggleLike = useCallback((slideId: string) => {
    setLikes(prev => {
      const newLikes = new Set(prev);
      if (newLikes.has(slideId)) {
        newLikes.delete(slideId);
      } else {
        newLikes.add(slideId);
      }
      return newLikes;
    });
  }, []);

  // Keyboard navigation
  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    switch (e.key) {
      case 'ArrowLeft':
        e.preventDefault();
        goToPrevious();
        break;
      case 'ArrowRight':
        e.preventDefault();
        goToNext();
        break;
      case ' ':
        e.preventDefault();
        setIsPaused(prev => !prev);
        break;
    }
  }, [goToPrevious, goToNext]);

  if (slides.length === 0) {
    return <div>No slides to display</div>;
  }

  return (
    <div
      ref={containerRef}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      onFocus={handleFocus}
      onBlur={handleBlur}
      onKeyDown={handleKeyDown}
      tabIndex={0}
      role="region"
      aria-label="Image carousel"
      aria-roledescription="carousel"
      style={{
        position: 'relative',
        width: '100%',
        maxWidth: '600px',
        outline: 'none'
      }}
    >
      {/* Main slide display */}
      <div
        style={{
          position: 'relative',
          paddingBottom: '66.67%', // 3:2 aspect ratio
          backgroundColor: '#f0f0f0',
          borderRadius: '8px',
          overflow: 'hidden'
        }}
      >
        <img
          src={currentSlide.imageUrl}
          alt={currentSlide.title || `Slide ${currentIndex + 1}`}
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            width: '100%',
            height: '100%',
            objectFit: 'cover'
          }}
        />

        {/* Title overlay */}
        {currentSlide.title && (
          <div
            style={{
              position: 'absolute',
              bottom: 0,
              left: 0,
              right: 0,
              padding: '20px',
              background: 'linear-gradient(transparent, rgba(0,0,0,0.7))',
              color: 'white'
            }}
          >
            <h3 style={{ margin: 0 }}>{currentSlide.title}</h3>
          </div>
        )}

        {/* Like button */}
        <button
          onClick={() => toggleLike(currentSlide.id)}
          aria-label={likes.has(currentSlide.id) ? 'Unlike' : 'Like'}
          style={{
            position: 'absolute',
            top: '12px',
            right: '12px',
            background: 'rgba(255,255,255,0.9)',
            border: 'none',
            borderRadius: '50%',
            width: '40px',
            height: '40px',
            cursor: 'pointer',
            fontSize: '20px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center'
          }}
        >
          {likes.has(currentSlide.id) ? '❤️' : '🤍'}
        </button>

        {/* Countdown indicator */}
        <div
          style={{
            position: 'absolute',
            top: '12px',
            left: '12px',
            background: 'rgba(0,0,0,0.6)',
            color: 'white',
            padding: '4px 10px',
            borderRadius: '12px',
            fontSize: '14px'
          }}
        >
          {isPaused ? '⏸️' : `${countdown}s`}
        </div>

        {/* Navigation arrows */}
        <button
          onClick={goToPrevious}
          aria-label="Previous slide"
          style={{
            position: 'absolute',
            left: '10px',
            top: '50%',
            transform: 'translateY(-50%)',
            background: 'rgba(255,255,255,0.8)',
            border: 'none',
            borderRadius: '50%',
            width: '36px',
            height: '36px',
            cursor: 'pointer',
            fontSize: '18px'
          }}
        >
          ‹
        </button>
        <button
          onClick={goToNext}
          aria-label="Next slide"
          style={{
            position: 'absolute',
            right: '10px',
            top: '50%',
            transform: 'translateY(-50%)',
            background: 'rgba(255,255,255,0.8)',
            border: 'none',
            borderRadius: '50%',
            width: '36px',
            height: '36px',
            cursor: 'pointer',
            fontSize: '18px'
          }}
        >
          ›
        </button>
      </div>

      {/* Progress bar */}
      <div
        style={{
          marginTop: '12px',
          height: '4px',
          backgroundColor: '#e0e0e0',
          borderRadius: '2px',
          overflow: 'hidden'
        }}
      >
        <div
          style={{
            height: '100%',
            backgroundColor: '#007bff',
            width: `${((currentSlide.duration - countdown) / currentSlide.duration) * 100}%`,
            transition: 'width 1s linear'
          }}
        />
      </div>

      {/* Dot indicators */}
      <div
        role="tablist"
        aria-label="Slide selection"
        style={{
          display: 'flex',
          justifyContent: 'center',
          gap: '8px',
          marginTop: '12px'
        }}
      >
        {slides.map((slide, index) => (
          <button
            key={slide.id}
            role="tab"
            aria-selected={index === currentIndex}
            aria-label={`Go to slide ${index + 1}`}
            onClick={() => goToSlide(index)}
            style={{
              width: '10px',
              height: '10px',
              borderRadius: '50%',
              border: 'none',
              backgroundColor: index === currentIndex ? '#007bff' : '#ccc',
              cursor: 'pointer',
              padding: 0
            }}
          />
        ))}
      </div>

      {/* Controls */}
      <div style={{ display: 'flex', justifyContent: 'center', gap: '10px', marginTop: '12px' }}>
        <button
          onClick={() => setIsPaused(prev => !prev)}
          style={{
            padding: '8px 16px',
            border: '1px solid #ccc',
            borderRadius: '4px',
            background: 'white',
            cursor: 'pointer'
          }}
        >
          {isPaused ? '▶️ Play' : '⏸️ Pause'}
        </button>
      </div>

      {/* Screen reader status */}
      <div
        role="status"
        aria-live="polite"
        aria-atomic="true"
        style={{
          position: 'absolute',
          width: '1px',
          height: '1px',
          overflow: 'hidden',
          clip: 'rect(0,0,0,0)'
        }}
      >
        Slide {currentIndex + 1} of {slides.length}
        {currentSlide.title && `: ${currentSlide.title}`}
      </div>
    </div>
  );
}

/**
 * Demo component with sample slides.
 */
export function ImageCarouselDemo() {
  const sampleSlides: CarouselSlide[] = [
    {
      id: 'slide1',
      imageUrl: 'https://picsum.photos/seed/1/800/600',
      title: 'Beautiful Landscape',
      duration: 5
    },
    {
      id: 'slide2',
      imageUrl: 'https://picsum.photos/seed/2/800/600',
      title: 'City at Night',
      duration: 3
    },
    {
      id: 'slide3',
      imageUrl: 'https://picsum.photos/seed/3/800/600',
      title: 'Mountain View',
      duration: 7
    },
    {
      id: 'slide4',
      imageUrl: 'https://picsum.photos/seed/4/800/600',
      title: 'Ocean Sunset',
      duration: 4
    }
  ];

  return (
    <div style={{ padding: '20px', fontFamily: 'system-ui' }}>
      <h2>Multi-Duration Image Carousel</h2>
      <p style={{ color: '#666', marginBottom: '20px' }}>
        Each slide has a different duration. Hover to pause. Use arrow keys to navigate.
        Press Space to toggle play/pause. Likes are saved to localStorage.
      </p>
      <ImageCarousel slides={sampleSlides} />
    </div>
  );
}

export default ImageCarousel;

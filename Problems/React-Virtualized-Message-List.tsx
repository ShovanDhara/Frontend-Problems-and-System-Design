// React Virtualized Message List — 100k+ variable-height messages with dynamic measurement, overscan, scroll-to-bottom

import React, { useState, useRef, useCallback, useEffect, useMemo } from 'react';

/**
 * Represents a chat message.
 */
interface Message {
  id: string;
  content: string;
  sender: string;
  timestamp: number;
}

/**
 * Props for the VirtualizedMessageList component.
 */
interface VirtualizedMessageListProps {
  /** Array of messages to display */
  messages: Message[];
  /** Height of the viewport in pixels */
  height: number;
  /** Number of items to render outside visible area (default: 3) */
  overscan?: number;
  /** Estimated item height for initial render (default: 60) */
  estimatedItemHeight?: number;
}

/**
 * Cache for measured item heights.
 */
interface HeightCache {
  [id: string]: number;
}

/**
 * Virtualized message list that efficiently renders large datasets.
 * 
 * Features:
 * - Only renders visible items plus overscan buffer
 * - Dynamic height measurement for variable-height items
 * - Smooth scrolling with proper positioning
 * - "Scroll to bottom" button when not at bottom
 * - Efficient updates when messages are added
 */
export function VirtualizedMessageList({
  messages,
  height,
  overscan = 3,
  estimatedItemHeight = 60
}: VirtualizedMessageListProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const measurementRef = useRef<HTMLDivElement>(null);
  
  // Height cache for measured items
  const heightCache = useRef<HeightCache>({});
  
  // Scroll state
  const [scrollTop, setScrollTop] = useState(0);
  const [isAtBottom, setIsAtBottom] = useState(true);
  
  // Track if we should auto-scroll on new messages
  const shouldAutoScroll = useRef(true);

  /**
   * Gets the height of an item from cache or returns estimate.
   */
  const getItemHeight = useCallback((id: string): number => {
    return heightCache.current[id] ?? estimatedItemHeight;
  }, [estimatedItemHeight]);

  /**
   * Calculates cumulative heights for positioning.
   */
  const itemPositions = useMemo(() => {
    const positions: { offset: number; height: number }[] = [];
    let offset = 0;
    
    for (const message of messages) {
      const itemHeight = getItemHeight(message.id);
      positions.push({ offset, height: itemHeight });
      offset += itemHeight;
    }
    
    return positions;
  }, [messages, getItemHeight]);

  /**
   * Total content height.
   */
  const totalHeight = useMemo(() => {
    if (itemPositions.length === 0) return 0;
    const last = itemPositions[itemPositions.length - 1];
    return last.offset + last.height;
  }, [itemPositions]);

  /**
   * Binary search to find the first visible item index.
   */
  const findStartIndex = useCallback((scrollTop: number): number => {
    let low = 0;
    let high = itemPositions.length - 1;
    
    while (low <= high) {
      const mid = Math.floor((low + high) / 2);
      const position = itemPositions[mid];
      
      if (position.offset + position.height < scrollTop) {
        low = mid + 1;
      } else if (position.offset > scrollTop) {
        high = mid - 1;
      } else {
        return mid;
      }
    }
    
    return Math.max(0, low);
  }, [itemPositions]);

  /**
   * Finds the last visible item index.
   */
  const findEndIndex = useCallback((scrollTop: number, viewportHeight: number): number => {
    const targetOffset = scrollTop + viewportHeight;
    let low = 0;
    let high = itemPositions.length - 1;
    
    while (low <= high) {
      const mid = Math.floor((low + high) / 2);
      const position = itemPositions[mid];
      
      if (position.offset < targetOffset) {
        low = mid + 1;
      } else {
        high = mid - 1;
      }
    }
    
    return Math.min(itemPositions.length - 1, low);
  }, [itemPositions]);

  /**
   * Calculate visible range with overscan.
   */
  const visibleRange = useMemo(() => {
    const startIndex = Math.max(0, findStartIndex(scrollTop) - overscan);
    const endIndex = Math.min(messages.length - 1, findEndIndex(scrollTop, height) + overscan);
    return { startIndex, endIndex };
  }, [scrollTop, height, findStartIndex, findEndIndex, overscan, messages.length]);

  /**
   * Handle scroll events.
   */
  const handleScroll = useCallback((e: React.UIEvent<HTMLDivElement>) => {
    const target = e.currentTarget;
    const newScrollTop = target.scrollTop;
    setScrollTop(newScrollTop);
    
    // Check if at bottom (with small threshold for floating point)
    const atBottom = target.scrollHeight - target.scrollTop - target.clientHeight < 10;
    setIsAtBottom(atBottom);
    shouldAutoScroll.current = atBottom;
  }, []);

  /**
   * Scroll to bottom of list.
   */
  const scrollToBottom = useCallback(() => {
    if (containerRef.current) {
      containerRef.current.scrollTop = containerRef.current.scrollHeight;
      shouldAutoScroll.current = true;
      setIsAtBottom(true);
    }
  }, []);

  /**
   * Measure item heights after render.
   */
  useEffect(() => {
    if (!measurementRef.current) return;
    
    const items = measurementRef.current.querySelectorAll('[data-message-id]');
    let updated = false;
    
    items.forEach((item) => {
      const id = item.getAttribute('data-message-id');
      if (id) {
        const measuredHeight = item.getBoundingClientRect().height;
        if (heightCache.current[id] !== measuredHeight) {
          heightCache.current[id] = measuredHeight;
          updated = true;
        }
      }
    });
    
    // Force re-render if heights changed
    if (updated) {
      setScrollTop(prev => prev); // Trigger re-calculation
    }
  });

  /**
   * Auto-scroll when new messages arrive (if at bottom).
   */
  useEffect(() => {
    if (shouldAutoScroll.current && containerRef.current) {
      containerRef.current.scrollTop = containerRef.current.scrollHeight;
    }
  }, [messages.length]);

  /**
   * Visible messages to render.
   */
  const visibleMessages = useMemo(() => {
    return messages.slice(visibleRange.startIndex, visibleRange.endIndex + 1);
  }, [messages, visibleRange]);

  /**
   * Render a single message item.
   */
  const renderMessage = (message: Message, index: number) => {
    const actualIndex = visibleRange.startIndex + index;
    const position = itemPositions[actualIndex];
    
    return (
      <div
        key={message.id}
        data-message-id={message.id}
        style={{
          position: 'absolute',
          top: position?.offset ?? 0,
          left: 0,
          right: 0,
          padding: '8px 12px',
          borderBottom: '1px solid #eee'
        }}
      >
        <div style={{ fontWeight: 'bold', fontSize: '14px', color: '#333' }}>
          {message.sender}
        </div>
        <div style={{ marginTop: '4px', fontSize: '14px', lineHeight: '1.4' }}>
          {message.content}
        </div>
        <div style={{ marginTop: '4px', fontSize: '12px', color: '#888' }}>
          {new Date(message.timestamp).toLocaleTimeString()}
        </div>
      </div>
    );
  };

  return (
    <div style={{ position: 'relative', height }}>
      {/* Scrollable container */}
      <div
        ref={containerRef}
        onScroll={handleScroll}
        style={{
          height: '100%',
          overflow: 'auto',
          position: 'relative'
        }}
      >
        {/* Measurement container (hidden, used for measuring heights) */}
        <div
          ref={measurementRef}
          style={{
            position: 'relative',
            height: totalHeight,
            width: '100%'
          }}
        >
          {/* Render only visible items */}
          {visibleMessages.map((message, index) => renderMessage(message, index))}
        </div>
      </div>
      
      {/* Scroll to bottom button */}
      {!isAtBottom && (
        <button
          onClick={scrollToBottom}
          style={{
            position: 'absolute',
            bottom: '20px',
            right: '20px',
            padding: '8px 16px',
            backgroundColor: '#007bff',
            color: 'white',
            border: 'none',
            borderRadius: '20px',
            cursor: 'pointer',
            boxShadow: '0 2px 8px rgba(0,0,0,0.2)',
            display: 'flex',
            alignItems: 'center',
            gap: '4px',
            fontSize: '14px'
          }}
          aria-label="Scroll to bottom"
        >
          ↓ New messages
        </button>
      )}
    </div>
  );
}

/**
 * Generates sample messages for demo.
 */
function generateMessages(count: number): Message[] {
  const senders = ['Alice', 'Bob', 'Charlie', 'Diana', 'Eve'];
  const loremWords = [
    'Lorem', 'ipsum', 'dolor', 'sit', 'amet', 'consectetur', 'adipiscing', 'elit',
    'sed', 'do', 'eiusmod', 'tempor', 'incididunt', 'ut', 'labore', 'et', 'dolore'
  ];
  
  return Array.from({ length: count }, (_, i) => {
    // Generate variable-length content to test dynamic heights
    const wordCount = Math.floor(Math.random() * 50) + 5;
    const content = Array.from({ length: wordCount }, () =>
      loremWords[Math.floor(Math.random() * loremWords.length)]
    ).join(' ');
    
    return {
      id: `msg_${i}`,
      content,
      sender: senders[Math.floor(Math.random() * senders.length)],
      timestamp: Date.now() - (count - i) * 60000
    };
  });
}

/**
 * Demo component showing the virtualized message list.
 */
export function VirtualizedMessageListDemo() {
  const [messages, setMessages] = useState<Message[]>(() => generateMessages(1000));
  
  // Add new message
  const addMessage = () => {
    const newMessage: Message = {
      id: `msg_${messages.length}`,
      content: `New message ${messages.length + 1}: Hello, this is a new message!`,
      sender: 'System',
      timestamp: Date.now()
    };
    setMessages(prev => [...prev, newMessage]);
  };
  
  // Load more messages
  const loadMore = () => {
    const moreMessages = generateMessages(1000).map((m, i) => ({
      ...m,
      id: `msg_${messages.length + i}`
    }));
    setMessages(prev => [...prev, ...moreMessages]);
  };

  return (
    <div style={{ padding: '20px', maxWidth: '600px' }}>
      <h2>Virtualized Message List ({messages.length.toLocaleString()} messages)</h2>
      
      <div style={{ marginBottom: '10px', display: 'flex', gap: '10px' }}>
        <button onClick={addMessage} style={{ padding: '8px 16px' }}>
          Add Message
        </button>
        <button onClick={loadMore} style={{ padding: '8px 16px' }}>
          Load 1000 More
        </button>
      </div>
      
      <div style={{ border: '1px solid #ccc', borderRadius: '8px', overflow: 'hidden' }}>
        <VirtualizedMessageList
          messages={messages}
          height={500}
          overscan={5}
        />
      </div>
    </div>
  );
}

export default VirtualizedMessageList;

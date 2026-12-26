// React Priority Modal Manager — (Uber/Razorpay) Accessible Modal with focus trap, Escape, backdrop, focus restore, priority management

import React, { useState, useEffect, useRef, useCallback, createContext, useContext } from 'react';

/**
 * Modal priority levels - higher number = higher priority.
 */
type ModalPriority = 'low' | 'medium' | 'high' | 'critical';

const priorityValues: Record<ModalPriority, number> = {
  low: 1,
  medium: 2,
  high: 3,
  critical: 4
};

/**
 * Modal configuration for the queue.
 */
interface ModalConfig {
  id: string;
  priority: ModalPriority;
  content: React.ReactNode;
  title?: string;
  onClose?: () => void;
  closeOnBackdrop?: boolean;
  closeOnEscape?: boolean;
}

/**
 * Context for modal manager.
 */
interface ModalContextType {
  openModal: (config: Omit<ModalConfig, 'id'>) => string;
  closeModal: (id: string) => void;
  closeAllModals: () => void;
}

const ModalContext = createContext<ModalContextType | null>(null);

/**
 * Hook to access the modal manager.
 */
export function useModal() {
  const context = useContext(ModalContext);
  if (!context) {
    throw new Error('useModal must be used within a ModalProvider');
  }
  return context;
}

/**
 * Gets all focusable elements within a container.
 */
function getFocusableElements(container: HTMLElement): HTMLElement[] {
  const elements = container.querySelectorAll(
    'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
  );
  return Array.from(elements) as HTMLElement[];
}

/**
 * Individual Modal component with accessibility features.
 */
interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  children: React.ReactNode;
  closeOnBackdrop?: boolean;
  closeOnEscape?: boolean;
}

export function Modal({
  isOpen,
  onClose,
  title,
  children,
  closeOnBackdrop = true,
  closeOnEscape = true
}: ModalProps) {
  const modalRef = useRef<HTMLDivElement>(null);
  const previousActiveElement = useRef<HTMLElement | null>(null);

  // Store the previously focused element and focus the modal
  useEffect(() => {
    if (isOpen) {
      previousActiveElement.current = document.activeElement as HTMLElement;
      
      // Focus the modal content after a brief delay to ensure it's rendered
      requestAnimationFrame(() => {
        if (modalRef.current) {
          const focusable = getFocusableElements(modalRef.current);
          if (focusable.length > 0) {
            focusable[0].focus();
          } else {
            modalRef.current.focus();
          }
        }
      });
    } else {
      // Restore focus when modal closes
      if (previousActiveElement.current) {
        previousActiveElement.current.focus();
      }
    }
  }, [isOpen]);

  // Handle escape key
  useEffect(() => {
    if (!isOpen || !closeOnEscape) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, closeOnEscape, onClose]);

  // Focus trap
  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    if (e.key !== 'Tab' || !modalRef.current) return;

    const focusable = getFocusableElements(modalRef.current);
    if (focusable.length === 0) return;

    const firstElement = focusable[0];
    const lastElement = focusable[focusable.length - 1];

    if (e.shiftKey) {
      // Shift+Tab: if on first element, go to last
      if (document.activeElement === firstElement) {
        e.preventDefault();
        lastElement.focus();
      }
    } else {
      // Tab: if on last element, go to first
      if (document.activeElement === lastElement) {
        e.preventDefault();
        firstElement.focus();
      }
    }
  }, []);

  // Handle backdrop click
  const handleBackdropClick = useCallback((e: React.MouseEvent) => {
    if (closeOnBackdrop && e.target === e.currentTarget) {
      onClose();
    }
  }, [closeOnBackdrop, onClose]);

  if (!isOpen) return null;

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(0, 0, 0, 0.5)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 1000
      }}
      onClick={handleBackdropClick}
      role="presentation"
    >
      <div
        ref={modalRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? 'modal-title' : undefined}
        tabIndex={-1}
        onKeyDown={handleKeyDown}
        style={{
          backgroundColor: 'white',
          borderRadius: '8px',
          boxShadow: '0 4px 20px rgba(0, 0, 0, 0.2)',
          maxWidth: '500px',
          width: '90%',
          maxHeight: '90vh',
          overflow: 'auto',
          outline: 'none'
        }}
      >
        {/* Header */}
        <div style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          padding: '16px 20px',
          borderBottom: '1px solid #eee'
        }}>
          {title && (
            <h2 id="modal-title" style={{ margin: 0, fontSize: '18px' }}>
              {title}
            </h2>
          )}
          <button
            onClick={onClose}
            aria-label="Close modal"
            style={{
              background: 'none',
              border: 'none',
              fontSize: '24px',
              cursor: 'pointer',
              padding: '0 4px',
              lineHeight: 1,
              color: '#666'
            }}
          >
            ×
          </button>
        </div>
        
        {/* Content */}
        <div style={{ padding: '20px' }}>
          {children}
        </div>
      </div>
    </div>
  );
}

/**
 * Generates a unique ID for modals.
 */
function generateModalId(): string {
  return `modal_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
}

/**
 * Modal Provider that manages a priority queue of modals.
 * Higher priority modals will close lower priority ones.
 */
export function ModalProvider({ children }: { children: React.ReactNode }) {
  const [modalQueue, setModalQueue] = useState<ModalConfig[]>([]);

  // Open a modal - closes lower priority modals
  const openModal = useCallback((config: Omit<ModalConfig, 'id'>): string => {
    const id = generateModalId();
    const fullConfig: ModalConfig = { ...config, id };
    
    setModalQueue(prev => {
      // Filter out modals with lower or equal priority
      const configPriority = priorityValues[config.priority];
      const filtered = prev.filter(m => {
        const existingPriority = priorityValues[m.priority];
        if (existingPriority < configPriority) {
          // Call onClose for modals being closed
          m.onClose?.();
          return false;
        }
        return true;
      });
      
      return [...filtered, fullConfig];
    });
    
    return id;
  }, []);

  // Close a specific modal
  const closeModal = useCallback((id: string) => {
    setModalQueue(prev => {
      const modal = prev.find(m => m.id === id);
      if (modal) {
        modal.onClose?.();
      }
      return prev.filter(m => m.id !== id);
    });
  }, []);

  // Close all modals
  const closeAllModals = useCallback(() => {
    setModalQueue(prev => {
      prev.forEach(m => m.onClose?.());
      return [];
    });
  }, []);

  // Get the current (topmost) modal
  const currentModal = modalQueue.length > 0 ? modalQueue[modalQueue.length - 1] : null;

  return (
    <ModalContext.Provider value={{ openModal, closeModal, closeAllModals }}>
      {children}
      
      {/* Render the current modal */}
      {currentModal && (
        <Modal
          isOpen={true}
          onClose={() => closeModal(currentModal.id)}
          title={currentModal.title}
          closeOnBackdrop={currentModal.closeOnBackdrop ?? true}
          closeOnEscape={currentModal.closeOnEscape ?? true}
        >
          {currentModal.content}
        </Modal>
      )}
    </ModalContext.Provider>
  );
}

/**
 * Hook to easily create modal content components.
 */
export function useModalActions(modalId: string) {
  const { closeModal } = useModal();
  
  return {
    close: () => closeModal(modalId)
  };
}

/**
 * Demo component showing the modal manager.
 */
export function ModalManagerDemo() {
  return (
    <ModalProvider>
      <ModalDemoContent />
    </ModalProvider>
  );
}

function ModalDemoContent() {
  const { openModal, closeAllModals } = useModal();

  const showLowPriorityModal = () => {
    openModal({
      priority: 'low',
      title: 'Low Priority Notice',
      content: (
        <div>
          <p>This is a low priority modal.</p>
          <p>It will be closed if a higher priority modal opens.</p>
        </div>
      )
    });
  };

  const showMediumPriorityModal = () => {
    openModal({
      priority: 'medium',
      title: 'Medium Priority Alert',
      content: (
        <div>
          <p>This is a medium priority modal.</p>
          <p>It closes low priority modals and can be closed by high priority ones.</p>
        </div>
      )
    });
  };

  const showHighPriorityModal = () => {
    openModal({
      priority: 'high',
      title: 'High Priority Warning',
      content: (
        <div>
          <p style={{ color: '#ff6b35' }}>⚠️ This is a high priority warning!</p>
          <p>It closes medium and low priority modals.</p>
        </div>
      )
    });
  };

  const showCriticalModal = () => {
    openModal({
      priority: 'critical',
      title: 'Critical Error',
      closeOnBackdrop: false,
      closeOnEscape: false,
      content: (
        <div>
          <p style={{ color: '#dc3545' }}>🚨 Critical system error!</p>
          <p>This modal cannot be dismissed by clicking outside or pressing Escape.</p>
          <p>It closes all other modals.</p>
        </div>
      )
    });
  };

  return (
    <div style={{ padding: '20px' }}>
      <h2>Priority Modal Manager Demo</h2>
      <p>Click buttons to open modals with different priorities:</p>
      
      <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', marginTop: '20px' }}>
        <button
          onClick={showLowPriorityModal}
          style={{ padding: '10px 20px', backgroundColor: '#28a745', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer' }}
        >
          Low Priority
        </button>
        <button
          onClick={showMediumPriorityModal}
          style={{ padding: '10px 20px', backgroundColor: '#17a2b8', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer' }}
        >
          Medium Priority
        </button>
        <button
          onClick={showHighPriorityModal}
          style={{ padding: '10px 20px', backgroundColor: '#ffc107', color: 'black', border: 'none', borderRadius: '4px', cursor: 'pointer' }}
        >
          High Priority
        </button>
        <button
          onClick={showCriticalModal}
          style={{ padding: '10px 20px', backgroundColor: '#dc3545', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer' }}
        >
          Critical
        </button>
        <button
          onClick={closeAllModals}
          style={{ padding: '10px 20px', backgroundColor: '#6c757d', color: 'white', border: 'none', borderRadius: '4px', cursor: 'pointer' }}
        >
          Close All
        </button>
      </div>
    </div>
  );
}

export default Modal;

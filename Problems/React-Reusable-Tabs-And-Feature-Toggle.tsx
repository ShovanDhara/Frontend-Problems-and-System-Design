// React Reusable Tabs and Feature Toggle — (Atlassian/Razorpay/Airbnb) Compound Tabs with ARIA, roving tabindex, controlled/uncontrolled, FeatureToggle

import React, { useState, useRef, useCallback, createContext, useContext, useMemo } from 'react';

// ==========================================
// TABS COMPONENT
// ==========================================

/**
 * Context for Tabs state.
 */
interface TabsContextType {
  activeTab: string;
  setActiveTab: (id: string) => void;
  registerTab: (id: string) => void;
  unregisterTab: (id: string) => void;
  tabs: string[];
}

const TabsContext = createContext<TabsContextType | null>(null);

/**
 * Hook to access Tabs context.
 */
function useTabsContext() {
  const context = useContext(TabsContext);
  if (!context) {
    throw new Error('Tab components must be used within a Tabs component');
  }
  return context;
}

/**
 * Props for the Tabs container.
 */
interface TabsProps {
  /** Controlled value - the active tab ID */
  value?: string;
  /** Default value for uncontrolled mode */
  defaultValue?: string;
  /** Callback when active tab changes */
  onChange?: (tabId: string) => void;
  /** Orientation of tabs */
  orientation?: 'horizontal' | 'vertical';
  children: React.ReactNode;
}

/**
 * Tabs container component - compound component pattern.
 * Supports both controlled and uncontrolled modes.
 */
export function Tabs({
  value,
  defaultValue,
  onChange,
  orientation = 'horizontal',
  children
}: TabsProps) {
  // Track registered tabs for roving tabindex
  const [tabs, setTabs] = useState<string[]>([]);
  
  // Internal state for uncontrolled mode
  const [internalValue, setInternalValue] = useState(defaultValue ?? '');
  
  // Determine if controlled
  const isControlled = value !== undefined;
  const activeTab = isControlled ? value : internalValue;

  const setActiveTab = useCallback((id: string) => {
    if (!isControlled) {
      setInternalValue(id);
    }
    onChange?.(id);
  }, [isControlled, onChange]);

  const registerTab = useCallback((id: string) => {
    setTabs(prev => {
      if (prev.includes(id)) return prev;
      return [...prev, id];
    });
  }, []);

  const unregisterTab = useCallback((id: string) => {
    setTabs(prev => prev.filter(t => t !== id));
  }, []);

  const contextValue = useMemo(() => ({
    activeTab,
    setActiveTab,
    registerTab,
    unregisterTab,
    tabs
  }), [activeTab, setActiveTab, registerTab, unregisterTab, tabs]);

  return (
    <TabsContext.Provider value={contextValue}>
      <div
        data-orientation={orientation}
        style={{
          display: 'flex',
          flexDirection: orientation === 'vertical' ? 'row' : 'column'
        }}
      >
        {children}
      </div>
    </TabsContext.Provider>
  );
}

/**
 * Props for TabList component.
 */
interface TabListProps {
  children: React.ReactNode;
  'aria-label'?: string;
}

/**
 * TabList - container for Tab buttons with roving tabindex keyboard navigation.
 */
export function TabList({ children, 'aria-label': ariaLabel }: TabListProps) {
  const { tabs, activeTab, setActiveTab } = useTabsContext();
  const listRef = useRef<HTMLDivElement>(null);

  // Handle keyboard navigation with roving tabindex
  const handleKeyDown = useCallback((e: React.KeyboardEvent) => {
    const currentIndex = tabs.indexOf(activeTab);
    let nextIndex = currentIndex;

    switch (e.key) {
      case 'ArrowRight':
      case 'ArrowDown':
        e.preventDefault();
        nextIndex = (currentIndex + 1) % tabs.length;
        break;
      case 'ArrowLeft':
      case 'ArrowUp':
        e.preventDefault();
        nextIndex = (currentIndex - 1 + tabs.length) % tabs.length;
        break;
      case 'Home':
        e.preventDefault();
        nextIndex = 0;
        break;
      case 'End':
        e.preventDefault();
        nextIndex = tabs.length - 1;
        break;
      default:
        return;
    }

    setActiveTab(tabs[nextIndex]);
    
    // Focus the new tab button
    const buttons = listRef.current?.querySelectorAll('[role="tab"]');
    (buttons?.[nextIndex] as HTMLElement)?.focus();
  }, [tabs, activeTab, setActiveTab]);

  return (
    <div
      ref={listRef}
      role="tablist"
      aria-label={ariaLabel}
      onKeyDown={handleKeyDown}
      style={{
        display: 'flex',
        borderBottom: '1px solid #e0e0e0',
        gap: '4px'
      }}
    >
      {children}
    </div>
  );
}

/**
 * Props for individual Tab button.
 */
interface TabProps {
  /** Unique identifier for this tab */
  id: string;
  /** Tab label */
  children: React.ReactNode;
  /** Whether the tab is disabled */
  disabled?: boolean;
}

/**
 * Tab button component with ARIA attributes.
 */
export function Tab({ id, children, disabled = false }: TabProps) {
  const { activeTab, setActiveTab, registerTab, unregisterTab } = useTabsContext();
  const isActive = activeTab === id;

  // Register/unregister tab on mount/unmount
  React.useEffect(() => {
    registerTab(id);
    return () => unregisterTab(id);
  }, [id, registerTab, unregisterTab]);

  const handleClick = useCallback(() => {
    if (!disabled) {
      setActiveTab(id);
    }
  }, [disabled, id, setActiveTab]);

  return (
    <button
      role="tab"
      id={`tab-${id}`}
      aria-selected={isActive}
      aria-controls={`panel-${id}`}
      tabIndex={isActive ? 0 : -1}
      disabled={disabled}
      onClick={handleClick}
      style={{
        padding: '10px 16px',
        border: 'none',
        background: isActive ? '#fff' : 'transparent',
        borderBottom: isActive ? '2px solid #007bff' : '2px solid transparent',
        color: disabled ? '#999' : isActive ? '#007bff' : '#333',
        cursor: disabled ? 'not-allowed' : 'pointer',
        fontWeight: isActive ? 600 : 400,
        fontSize: '14px',
        transition: 'all 0.15s ease'
      }}
    >
      {children}
    </button>
  );
}

/**
 * Props for TabPanel component.
 */
interface TabPanelProps {
  /** ID matching the Tab this panel belongs to */
  id: string;
  children: React.ReactNode;
}

/**
 * TabPanel - content area that shows when its tab is active.
 */
export function TabPanel({ id, children }: TabPanelProps) {
  const { activeTab } = useTabsContext();
  const isActive = activeTab === id;

  return (
    <div
      role="tabpanel"
      id={`panel-${id}`}
      aria-labelledby={`tab-${id}`}
      hidden={!isActive}
      tabIndex={0}
      style={{
        padding: '16px',
        display: isActive ? 'block' : 'none'
      }}
    >
      {children}
    </div>
  );
}

// ==========================================
// FEATURE TOGGLE
// ==========================================

/**
 * Feature flags type.
 */
type FeatureFlags = Record<string, boolean>;

/**
 * Context for feature flags.
 */
interface FeatureContextType {
  flags: FeatureFlags;
  isEnabled: (feature: string) => boolean;
  setFlag: (feature: string, enabled: boolean) => void;
}

const FeatureContext = createContext<FeatureContextType | null>(null);

/**
 * Hook to access feature flags.
 */
export function useFeatureFlags() {
  const context = useContext(FeatureContext);
  if (!context) {
    throw new Error('useFeatureFlags must be used within a FeatureProvider');
  }
  return context;
}

/**
 * Hook to check a specific feature flag.
 */
export function useFeature(feature: string): boolean {
  const { isEnabled } = useFeatureFlags();
  return isEnabled(feature);
}

/**
 * Props for FeatureProvider.
 */
interface FeatureProviderProps {
  /** Initial feature flags */
  initialFlags?: FeatureFlags;
  children: React.ReactNode;
}

/**
 * Feature flag provider - manages feature toggle state.
 */
export function FeatureProvider({ initialFlags = {}, children }: FeatureProviderProps) {
  const [flags, setFlags] = useState<FeatureFlags>(initialFlags);

  const isEnabled = useCallback((feature: string): boolean => {
    return flags[feature] ?? false;
  }, [flags]);

  const setFlag = useCallback((feature: string, enabled: boolean) => {
    setFlags(prev => ({ ...prev, [feature]: enabled }));
  }, []);

  const contextValue = useMemo(() => ({
    flags,
    isEnabled,
    setFlag
  }), [flags, isEnabled, setFlag]);

  return (
    <FeatureContext.Provider value={contextValue}>
      {children}
    </FeatureContext.Provider>
  );
}

/**
 * Props for FeatureToggle component.
 */
interface FeatureToggleProps {
  /** Name of the feature flag */
  feature: string;
  /** Content to show when feature is enabled */
  children: React.ReactNode;
  /** Optional content to show when feature is disabled */
  fallback?: React.ReactNode;
}

/**
 * Conditional render component based on feature flag.
 */
export function FeatureToggle({ feature, children, fallback = null }: FeatureToggleProps) {
  const isEnabled = useFeature(feature);
  return <>{isEnabled ? children : fallback}</>;
}

// ==========================================
// DEMO COMPONENT
// ==========================================

/**
 * Demo showing both Tabs and FeatureToggle.
 */
export function TabsAndFeatureToggleDemo() {
  const [activeTab, setActiveTab] = useState('tab1');
  
  return (
    <FeatureProvider initialFlags={{ newDashboard: true, betaFeatures: false, darkMode: false }}>
      <div style={{ padding: '20px', maxWidth: '600px', fontFamily: 'system-ui' }}>
        <h2>Reusable Tabs</h2>
        
        {/* Uncontrolled Tabs */}
        <h3>Uncontrolled Tabs</h3>
        <Tabs defaultValue="overview">
          <TabList aria-label="Main tabs">
            <Tab id="overview">Overview</Tab>
            <Tab id="features">Features</Tab>
            <Tab id="settings">Settings</Tab>
            <Tab id="disabled" disabled>Disabled</Tab>
          </TabList>
          <TabPanel id="overview">
            <h4>Overview Content</h4>
            <p>This is the overview tab content. Use arrow keys to navigate between tabs.</p>
          </TabPanel>
          <TabPanel id="features">
            <h4>Features Content</h4>
            <p>This panel shows the features of our product.</p>
          </TabPanel>
          <TabPanel id="settings">
            <h4>Settings Content</h4>
            <p>Manage your settings here.</p>
          </TabPanel>
          <TabPanel id="disabled">
            <p>This content won't be shown.</p>
          </TabPanel>
        </Tabs>

        {/* Controlled Tabs */}
        <h3 style={{ marginTop: '30px' }}>Controlled Tabs</h3>
        <Tabs value={activeTab} onChange={setActiveTab}>
          <TabList aria-label="Controlled tabs">
            <Tab id="tab1">Tab 1</Tab>
            <Tab id="tab2">Tab 2</Tab>
            <Tab id="tab3">Tab 3</Tab>
          </TabList>
          <TabPanel id="tab1">Content for Tab 1</TabPanel>
          <TabPanel id="tab2">Content for Tab 2</TabPanel>
          <TabPanel id="tab3">Content for Tab 3</TabPanel>
        </Tabs>
        <p style={{ fontSize: '14px', color: '#666' }}>Current tab: {activeTab}</p>

        {/* Feature Toggle Demo */}
        <h2 style={{ marginTop: '40px' }}>Feature Toggle</h2>
        <FeatureToggleDemo />
      </div>
    </FeatureProvider>
  );
}

function FeatureToggleDemo() {
  const { flags, setFlag } = useFeatureFlags();

  return (
    <div>
      {/* Feature flag controls */}
      <div style={{ marginBottom: '20px' }}>
        <h4>Toggle Features:</h4>
        {Object.entries(flags).map(([feature, enabled]) => (
          <label key={feature} style={{ display: 'block', marginBottom: '8px' }}>
            <input
              type="checkbox"
              checked={enabled}
              onChange={(e) => setFlag(feature, e.target.checked)}
            />
            {' '}{feature}
          </label>
        ))}
      </div>

      {/* Conditional content based on features */}
      <div style={{ padding: '16px', backgroundColor: '#f5f5f5', borderRadius: '8px' }}>
        <FeatureToggle feature="newDashboard">
          <div style={{ padding: '12px', backgroundColor: '#e3f2fd', borderRadius: '4px', marginBottom: '12px' }}>
            ✨ New Dashboard (newDashboard is enabled)
          </div>
        </FeatureToggle>

        <FeatureToggle 
          feature="betaFeatures" 
          fallback={<p style={{ color: '#888' }}>Beta features are disabled</p>}
        >
          <div style={{ padding: '12px', backgroundColor: '#fff3e0', borderRadius: '4px', marginBottom: '12px' }}>
            🧪 Beta Features Active!
          </div>
        </FeatureToggle>

        <FeatureToggle feature="darkMode">
          <div style={{ padding: '12px', backgroundColor: '#333', color: '#fff', borderRadius: '4px' }}>
            🌙 Dark Mode Enabled
          </div>
        </FeatureToggle>
      </div>
    </div>
  );
}

export default Tabs;

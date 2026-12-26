// Flip Phone Multi-Tap Keypad — (Microsoft) Multi-tap letter cycling within configurable timeout, backspace

/**
 * Keypad mapping for a traditional flip phone.
 * Each key (2-9) maps to a sequence of letters.
 */
const KEYPAD_MAP: Record<string, string[]> = {
  '2': ['a', 'b', 'c'],
  '3': ['d', 'e', 'f'],
  '4': ['g', 'h', 'i'],
  '5': ['j', 'k', 'l'],
  '6': ['m', 'n', 'o'],
  '7': ['p', 'q', 'r', 's'],
  '8': ['t', 'u', 'v'],
  '9': ['w', 'x', 'y', 'z'],
  '0': [' '], // Space
  '1': ['.', ',', '!', '?', "'", '"', '-'] // Punctuation
};

/**
 * State for the multi-tap input system.
 */
interface MultiTapState {
  text: string;
  currentKey: string | null;
  currentIndex: number;
  lastKeyTime: number;
}

/**
 * Options for the MultiTap class.
 */
interface MultiTapOptions {
  /** Timeout in ms before the current character is committed (default: 1000) */
  timeout?: number;
  /** Callback when text changes */
  onTextChange?: (text: string) => void;
  /** Callback when a character is committed */
  onCommit?: (char: string) => void;
}

/**
 * Multi-tap text input system like old flip phones.
 * 
 * Features:
 * - Press a key multiple times to cycle through its letters
 * - Automatic commit after timeout
 * - Backspace support
 * - Current character preview before commit
 * - Configurable timeout
 */
export class MultiTapKeypad {
  private state: MultiTapState;
  private timeout: number;
  private timeoutId: ReturnType<typeof setTimeout> | null = null;
  private onTextChange?: (text: string) => void;
  private onCommit?: (char: string) => void;

  constructor(options: MultiTapOptions = {}) {
    this.timeout = options.timeout ?? 1000;
    this.onTextChange = options.onTextChange;
    this.onCommit = options.onCommit;
    
    this.state = {
      text: '',
      currentKey: null,
      currentIndex: 0,
      lastKeyTime: 0
    };
  }

  /**
   * Handles a key press.
   * Returns the current display text (including uncommitted character).
   */
  press(key: string): string {
    const now = Date.now();
    
    // Clear any pending timeout
    this.clearPendingTimeout();
    
    // Handle backspace
    if (key === 'backspace' || key === '*') {
      return this.handleBackspace();
    }
    
    // Handle confirm/commit current character (# key on flip phones)
    if (key === '#' || key === 'enter') {
      this.commitCurrentChar();
      return this.getDisplayText();
    }
    
    // Check if key has a mapping
    const letters = KEYPAD_MAP[key];
    if (!letters) {
      return this.getDisplayText();
    }
    
    // Check if this is a continuation of the same key within timeout
    const isSameKey = this.state.currentKey === key;
    const isWithinTimeout = now - this.state.lastKeyTime < this.timeout;
    
    if (isSameKey && isWithinTimeout) {
      // Cycle to next letter
      this.state.currentIndex = (this.state.currentIndex + 1) % letters.length;
    } else {
      // New key or timeout expired
      // First commit any pending character
      this.commitCurrentChar();
      
      // Start new character
      this.state.currentKey = key;
      this.state.currentIndex = 0;
    }
    
    this.state.lastKeyTime = now;
    
    // Schedule auto-commit
    this.scheduleCommit();
    
    // Notify of change
    this.notifyChange();
    
    return this.getDisplayText();
  }

  /**
   * Handles backspace key.
   */
  private handleBackspace(): string {
    if (this.state.currentKey) {
      // Cancel current uncommitted character
      this.state.currentKey = null;
      this.state.currentIndex = 0;
    } else if (this.state.text.length > 0) {
      // Delete last committed character
      this.state.text = this.state.text.slice(0, -1);
    }
    
    this.notifyChange();
    return this.getDisplayText();
  }

  /**
   * Commits the current character to the text.
   */
  private commitCurrentChar(): void {
    if (this.state.currentKey) {
      const letters = KEYPAD_MAP[this.state.currentKey];
      if (letters) {
        const char = letters[this.state.currentIndex];
        this.state.text += char;
        this.onCommit?.(char);
      }
      
      this.state.currentKey = null;
      this.state.currentIndex = 0;
    }
  }

  /**
   * Schedules auto-commit after timeout.
   */
  private scheduleCommit(): void {
    this.timeoutId = setTimeout(() => {
      this.commitCurrentChar();
      this.notifyChange();
    }, this.timeout);
  }

  /**
   * Clears pending timeout.
   */
  private clearPendingTimeout(): void {
    if (this.timeoutId) {
      clearTimeout(this.timeoutId);
      this.timeoutId = null;
    }
  }

  /**
   * Notifies listener of text change.
   */
  private notifyChange(): void {
    this.onTextChange?.(this.getDisplayText());
  }

  /**
   * Gets the current display text including uncommitted character.
   */
  getDisplayText(): string {
    if (this.state.currentKey) {
      const letters = KEYPAD_MAP[this.state.currentKey];
      if (letters) {
        return this.state.text + letters[this.state.currentIndex];
      }
    }
    return this.state.text;
  }

  /**
   * Gets the committed text only.
   */
  getCommittedText(): string {
    return this.state.text;
  }

  /**
   * Gets the current uncommitted character (if any).
   */
  getCurrentChar(): string | null {
    if (this.state.currentKey) {
      const letters = KEYPAD_MAP[this.state.currentKey];
      if (letters) {
        return letters[this.state.currentIndex];
      }
    }
    return null;
  }

  /**
   * Checks if there's an uncommitted character.
   */
  hasPendingChar(): boolean {
    return this.state.currentKey !== null;
  }

  /**
   * Clears all text and state.
   */
  clear(): string {
    this.clearPendingTimeout();
    this.state = {
      text: '',
      currentKey: null,
      currentIndex: 0,
      lastKeyTime: 0
    };
    this.notifyChange();
    return '';
  }

  /**
   * Force commits any pending character.
   */
  commit(): string {
    this.clearPendingTimeout();
    this.commitCurrentChar();
    this.notifyChange();
    return this.state.text;
  }

  /**
   * Disposes of the keypad, clearing timeouts.
   */
  dispose(): void {
    this.clearPendingTimeout();
  }
}

/**
 * Converts a string to key presses for flip phone input.
 * Useful for auto-typing or simulating input.
 */
export function textToKeyPresses(text: string): string[] {
  const presses: string[] = [];
  let lastKey: string | null = null;
  
  // Build reverse mapping: letter -> [key, index]
  const reverseMap = new Map<string, [string, number]>();
  for (const [key, letters] of Object.entries(KEYPAD_MAP)) {
    for (let i = 0; i < letters.length; i++) {
      reverseMap.set(letters[i], [key, i]);
    }
  }
  
  for (const char of text.toLowerCase()) {
    const mapping = reverseMap.get(char);
    if (!mapping) continue;
    
    const [key, index] = mapping;
    
    // If same key as last, need to add a pause (represented as #)
    if (key === lastKey) {
      presses.push('#'); // Commit previous character
    }
    
    // Press key (index + 1) times
    for (let i = 0; i <= index; i++) {
      presses.push(key);
    }
    
    lastKey = key;
  }
  
  return presses;
}

/**
 * Simulates typing text with the multi-tap keypad.
 * Returns a promise that resolves when complete.
 */
export async function simulateTyping(
  keypad: MultiTapKeypad,
  text: string,
  typingDelay: number = 200
): Promise<string> {
  const presses = textToKeyPresses(text);
  
  for (const key of presses) {
    keypad.press(key);
    await new Promise(resolve => setTimeout(resolve, typingDelay));
  }
  
  // Final commit
  keypad.commit();
  
  return keypad.getCommittedText();
}

/**
 * Creates a functional interface for the multi-tap keypad.
 */
export function createMultiTapInput(options: MultiTapOptions = {}) {
  const keypad = new MultiTapKeypad(options);
  
  return {
    press: (key: string) => keypad.press(key),
    getText: () => keypad.getDisplayText(),
    getCommittedText: () => keypad.getCommittedText(),
    getCurrentChar: () => keypad.getCurrentChar(),
    hasPendingChar: () => keypad.hasPendingChar(),
    clear: () => keypad.clear(),
    commit: () => keypad.commit(),
    dispose: () => keypad.dispose()
  };
}

/**
 * Gets the available characters for a key.
 */
export function getKeyCharacters(key: string): string[] {
  return KEYPAD_MAP[key] ?? [];
}

/**
 * Gets all available keys.
 */
export function getAvailableKeys(): string[] {
  return Object.keys(KEYPAD_MAP);
}

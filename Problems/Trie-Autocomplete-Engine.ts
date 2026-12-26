// Trie Autocomplete Engine — Prefix Trie with Top-K Frequency Ranking and Case-Insensitive Search

/**
 * Represents a node in the Trie data structure.
 * Each node contains children for each character and metadata for complete words.
 */
interface TrieNode {
  children: Map<string, TrieNode>;
  isEndOfWord: boolean;
  frequency: number;
  word: string | null; // Stores the original word at end nodes for case preservation
}

/**
 * Creates a new empty Trie node.
 */
function createNode(): TrieNode {
  return {
    children: new Map(),
    isEndOfWord: false,
    frequency: 0,
    word: null
  };
}

/**
 * Trie-based autocomplete engine with frequency-ranked suggestions.
 * 
 * Features:
 * - O(m) insert and search where m is word length
 * - Case-insensitive matching with original case preservation
 * - Frequency tracking for popularity-based ranking
 * - Top-K suggestions with efficient retrieval
 */
export class AutocompleteTrie {
  private root: TrieNode;
  private caseSensitive: boolean;
  
  constructor(caseSensitive: boolean = false) {
    this.root = createNode();
    this.caseSensitive = caseSensitive;
  }
  
  /**
   * Normalizes a string based on case sensitivity setting.
   */
  private normalize(str: string): string {
    return this.caseSensitive ? str : str.toLowerCase();
  }
  
  /**
   * Inserts a word into the trie with an optional frequency boost.
   * If the word exists, increments its frequency.
   * 
   * @param word - The word to insert
   * @param frequency - Initial frequency or frequency increment (default: 1)
   */
  insert(word: string, frequency: number = 1): void {
    if (!word || word.length === 0) {
      return;
    }
    
    const normalizedWord = this.normalize(word);
    let current = this.root;
    
    // Traverse/create path for each character
    for (const char of normalizedWord) {
      if (!current.children.has(char)) {
        current.children.set(char, createNode());
      }
      current = current.children.get(char)!;
    }
    
    // Mark end of word and update frequency
    current.isEndOfWord = true;
    current.frequency += frequency;
    // Preserve original case of the word (use first inserted or highest frequency)
    if (!current.word) {
      current.word = word;
    }
  }
  
  /**
   * Checks if an exact word exists in the trie.
   * 
   * @param word - The word to search for
   * @returns True if the exact word exists
   */
  search(word: string): boolean {
    const node = this.findNode(this.normalize(word));
    return node !== null && node.isEndOfWord;
  }
  
  /**
   * Checks if any word in the trie starts with the given prefix.
   * 
   * @param prefix - The prefix to check
   * @returns True if any word has this prefix
   */
  startsWith(prefix: string): boolean {
    return this.findNode(this.normalize(prefix)) !== null;
  }
  
  /**
   * Finds the node corresponding to the last character of a string.
   * Returns null if the path doesn't exist.
   */
  private findNode(str: string): TrieNode | null {
    let current = this.root;
    
    for (const char of str) {
      if (!current.children.has(char)) {
        return null;
      }
      current = current.children.get(char)!;
    }
    
    return current;
  }
  
  /**
   * Gets autocomplete suggestions for a prefix, ranked by frequency.
   * 
   * @param prefix - The prefix to autocomplete
   * @param limit - Maximum number of suggestions (default: 10)
   * @returns Array of suggestions sorted by frequency (highest first)
   */
  getSuggestions(prefix: string, limit: number = 10): string[] {
    const normalizedPrefix = this.normalize(prefix);
    const prefixNode = this.findNode(normalizedPrefix);
    
    if (!prefixNode) {
      return [];
    }
    
    // Collect all words under this prefix with their frequencies
    const suggestions: Array<{ word: string; frequency: number }> = [];
    this.collectWords(prefixNode, suggestions);
    
    // Sort by frequency descending, then alphabetically for ties
    suggestions.sort((a, b) => {
      if (b.frequency !== a.frequency) {
        return b.frequency - a.frequency;
      }
      return a.word.localeCompare(b.word);
    });
    
    // Return top K results
    return suggestions.slice(0, limit).map(s => s.word);
  }
  
  /**
   * Recursively collects all complete words under a node.
   */
  private collectWords(
    node: TrieNode,
    results: Array<{ word: string; frequency: number }>
  ): void {
    if (node.isEndOfWord && node.word) {
      results.push({ word: node.word, frequency: node.frequency });
    }
    
    for (const child of node.children.values()) {
      this.collectWords(child, results);
    }
  }
  
  /**
   * Gets the frequency of a specific word.
   * 
   * @param word - The word to look up
   * @returns The frequency, or 0 if word doesn't exist
   */
  getFrequency(word: string): number {
    const node = this.findNode(this.normalize(word));
    return node?.isEndOfWord ? node.frequency : 0;
  }
  
  /**
   * Increments the frequency of an existing word.
   * Does nothing if the word doesn't exist.
   * 
   * @param word - The word to boost
   * @param amount - Amount to increase frequency by (default: 1)
   */
  incrementFrequency(word: string, amount: number = 1): void {
    const node = this.findNode(this.normalize(word));
    if (node?.isEndOfWord) {
      node.frequency += amount;
    }
  }
  
  /**
   * Removes a word from the trie.
   * Note: This is a soft delete - just marks the node as not end of word.
   * For space efficiency in production, consider implementing node cleanup.
   * 
   * @param word - The word to remove
   * @returns True if the word was removed, false if it didn't exist
   */
  remove(word: string): boolean {
    const node = this.findNode(this.normalize(word));
    if (node?.isEndOfWord) {
      node.isEndOfWord = false;
      node.frequency = 0;
      node.word = null;
      return true;
    }
    return false;
  }
  
  /**
   * Gets all words in the trie.
   * 
   * @returns Array of all words
   */
  getAllWords(): string[] {
    const results: Array<{ word: string; frequency: number }> = [];
    this.collectWords(this.root, results);
    return results.map(r => r.word);
  }
  
  /**
   * Builds the trie from an array of words.
   * Useful for initial population from a dictionary.
   * 
   * @param words - Array of words to insert
   */
  buildFromArray(words: string[]): void {
    for (const word of words) {
      this.insert(word);
    }
  }
  
  /**
   * Builds the trie from a frequency map.
   * 
   * @param wordFrequencies - Map of word to frequency
   */
  buildFromFrequencyMap(wordFrequencies: Map<string, number> | Record<string, number>): void {
    const entries = wordFrequencies instanceof Map
      ? wordFrequencies.entries()
      : Object.entries(wordFrequencies);
    
    for (const [word, frequency] of entries) {
      this.insert(word, frequency);
    }
  }
  
  /**
   * Gets the total number of words in the trie.
   */
  get size(): number {
    return this.getAllWords().length;
  }
}

/**
 * Enhanced autocomplete with recent searches tracking.
 * Combines trie-based suggestions with user's recent searches.
 */
export class RecentSearchAutocomplete extends AutocompleteTrie {
  private recentSearches: string[] = [];
  private maxRecent: number;
  
  constructor(maxRecent: number = 5) {
    super(false); // Case-insensitive
    this.maxRecent = maxRecent;
  }
  
  /**
   * Records a search query as recent.
   * Also inserts/boosts in the main trie.
   */
  recordSearch(query: string): void {
    // Add to trie with frequency boost
    this.insert(query);
    this.incrementFrequency(query);
    
    // Add to recent searches (remove duplicates first)
    this.recentSearches = this.recentSearches.filter(
      s => s.toLowerCase() !== query.toLowerCase()
    );
    this.recentSearches.unshift(query);
    
    // Trim to max size
    if (this.recentSearches.length > this.maxRecent) {
      this.recentSearches.pop();
    }
  }
  
  /**
   * Gets suggestions including recent searches at the top.
   */
  getSuggestionsWithRecent(prefix: string, limit: number = 10): string[] {
    const normalizedPrefix = prefix.toLowerCase();
    
    // Filter recent searches matching prefix
    const recentMatches = this.recentSearches.filter(
      s => s.toLowerCase().startsWith(normalizedPrefix)
    );
    
    // Get trie suggestions
    const trieSuggestions = this.getSuggestions(prefix, limit);
    
    // Combine: recent first, then trie suggestions (excluding duplicates)
    const seen = new Set(recentMatches.map(s => s.toLowerCase()));
    const uniqueTrieSuggestions = trieSuggestions.filter(
      s => !seen.has(s.toLowerCase())
    );
    
    return [...recentMatches, ...uniqueTrieSuggestions].slice(0, limit);
  }
  
  /**
   * Clears recent search history.
   */
  clearRecent(): void {
    this.recentSearches = [];
  }
}

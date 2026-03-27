import { MemoryStore } from './storage.js';

export interface Preferences {
  model?: string;
  timeout?: number;
  logLevel?: string;
  theme?: string;
  autoSaveHistory?: boolean;
  maxHistoryTokens?: number;
}

const DEFAULT_PREFERENCES: Preferences = {
  model: 'mistralai/mistral-7b-instruct',
  timeout: 30000,
  logLevel: 'info',
  theme: 'default',
  autoSaveHistory: true,
  maxHistoryTokens: 12000,
};

export class PreferencesManager {
  private store: MemoryStore;
  private cache: Preferences | null = null;

  constructor() {
    this.store = new MemoryStore();
  }

  async get(): Promise<Preferences> {
    if (this.cache) {
      return this.cache;
    }

    const stored = await this.store.load<Preferences>('preferences');
    this.cache = { ...DEFAULT_PREFERENCES, ...stored };
    return this.cache;
  }

  async set(prefs: Partial<Preferences>): Promise<void> {
    const current = await this.get();
    const updated = { ...current, ...prefs };
    this.cache = updated;
    await this.store.save('preferences', updated);
  }

  async reset(): Promise<void> {
    this.cache = { ...DEFAULT_PREFERENCES };
    await this.store.save('preferences', this.cache);
  }

  async getPreference<K extends keyof Preferences>(key: K): Promise<Preferences[K]> {
    const prefs = await this.get();
    return prefs[key] ?? DEFAULT_PREFERENCES[key];
  }

  async setPreference<K extends keyof Preferences>(key: K, value: Preferences[K]): Promise<void> {
    await this.set({ [key]: value });
  }
}

export default PreferencesManager;
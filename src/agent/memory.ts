import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';

export interface MemoryEntry {
  id: string;
  type: 'conversation' | 'fact' | 'preference' | 'command' | 'result';
  content: string;
  timestamp: number;
  metadata?: Record<string, unknown>;
}

export interface MemorySearchResult {
  entry: MemoryEntry;
  score: number;
}

export class MemoryStore {
  private entries: MemoryEntry[] = [];
  private memoryPath: string;
  private maxEntries: number;
  private retentionDays: number;

  constructor(options?: { maxEntries?: number; retentionDays?: number }) {
    this.maxEntries = options?.maxEntries || 1000;
    this.retentionDays = options?.retentionDays || 30;
    this.memoryPath = path.join(os.homedir(), '.ubuntu-ai-agent', 'memory.json');
    this.load();
  }

  private load(): void {
    try {
      if (fs.existsSync(this.memoryPath)) {
        const data = fs.readFileSync(this.memoryPath, 'utf-8');
        this.entries = JSON.parse(data);
        this.cleanup();
      }
    } catch (err) {
      console.error('Failed to load memory:', err);
      this.entries = [];
    }
  }

  private save(): void {
    try {
      const dir = path.dirname(this.memoryPath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      fs.writeFileSync(this.memoryPath, JSON.stringify(this.entries, null, 2));
    } catch (err) {
      console.error('Failed to save memory:', err);
    }
  }

  private cleanup(): void {
    const now = Date.now();
    const cutoff = now - (this.retentionDays * 24 * 60 * 60 * 1000);
    this.entries = this.entries.filter(e => e.timestamp > cutoff);
    if (this.entries.length > this.maxEntries) {
      this.entries = this.entries.slice(-this.maxEntries);
    }
  }

  add(type: MemoryEntry['type'], content: string, metadata?: Record<string, unknown>): MemoryEntry {
    const entry: MemoryEntry = {
      id: `mem-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      type,
      content,
      timestamp: Date.now(),
      metadata,
    };
    this.entries.push(entry);
    this.cleanup();
    this.save();
    return entry;
  }

  search(query: string, limit = 10): MemorySearchResult[] {
    const queryLower = query.toLowerCase();
    const results: MemorySearchResult[] = [];

    for (const entry of this.entries) {
      let score = 0;
      const contentLower = entry.content.toLowerCase();

      if (contentLower.includes(queryLower)) {
        score = 1;
        if (contentLower.startsWith(queryLower)) score = 2;
      }

      const queryWords = queryLower.split(/\s+/);
      const matches = queryWords.filter(w => w.length > 2 && contentLower.includes(w)).length;
      score += matches * 0.5;

      if (score > 0) {
        results.push({ entry, score });
      }
    }

    return results
      .sort((a, b) => b.score - a.score)
      .slice(0, limit);
  }

  getRecent(type?: MemoryEntry['type'], limit = 20): MemoryEntry[] {
    let filtered = this.entries;
    if (type) {
      filtered = filtered.filter(e => e.type === type);
    }
    return filtered.slice(-limit).reverse();
  }

  getContext(limit = 10): string {
    const recent = this.getRecent(undefined, limit);
    if (recent.length === 0) return '';

    const lines = ['## Recent Context'];
    for (const entry of recent) {
      const time = new Date(entry.timestamp).toLocaleString();
      lines.push(`- [${entry.type}] ${time}: ${entry.content.substring(0, 100)}`);
    }
    return lines.join('\n');
  }

  getCommandsForContext(): string {
    const commands = this.entries
      .filter(e => e.type === 'command')
      .slice(-20)
      .map(e => e.content);

    if (commands.length === 0) return '';
    return `## Previously Executed Commands\n${commands.join('\n')}`;
  }

  rememberUserPreference(key: string, value: string): void {
    this.add('preference', `${key}: ${value}`, { key });
  }

  getPreference(key: string): string | null {
    const prefs = this.entries.filter(e => e.type === 'preference' && e.metadata?.key === key);
    if (prefs.length === 0) return null;
    return prefs[prefs.length - 1].content.split(': ')[1] || null;
  }

  clear(): void {
    this.entries = [];
    this.save();
  }

  getStats(): { total: number; byType: Record<string, number> } {
    const byType: Record<string, number> = {};
    for (const entry of this.entries) {
      byType[entry.type] = (byType[entry.type] || 0) + 1;
    }
    return { total: this.entries.length, byType };
  }
}

export const memory = new MemoryStore();

export default memory;
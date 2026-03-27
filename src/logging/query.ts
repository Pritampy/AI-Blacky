import { AuditEntry } from './audit.js';

export interface QueryOptions {
  start?: Date;
  end?: Date;
  type?: string;
  limit?: number;
}

const MAX_ENTRIES = 1000;

export class LogHistory {
  private entries: AuditEntry[] = [];

  add(entry: AuditEntry): void {
    this.entries.push(entry);
    if (this.entries.length > MAX_ENTRIES) {
      this.entries.shift();
    }
  }

  query(options: QueryOptions = {}): AuditEntry[] {
    let results = [...this.entries];

    if (options.start) {
      results = results.filter((e) => new Date(e.timestamp) >= options.start!);
    }

    if (options.end) {
      results = results.filter((e) => new Date(e.timestamp) <= options.end!);
    }

    if (options.type) {
      results = results.filter((e) => e.type === options.type);
    }

    if (options.limit) {
      results = results.slice(-options.limit);
    }

    return results;
  }

  export(format: 'json' | 'csv'): string {
    if (format === 'json') {
      return JSON.stringify(this.entries, null, 2);
    }

    const headers = 'timestamp,type,data\n';
    const rows = this.entries
      .map((e) => `${e.timestamp},${e.type},"${JSON.stringify(e.data).replace(/"/g, '""')}"`)
      .join('\n');
    return headers + rows;
  }

  clear(): void {
    this.entries = [];
  }

  size(): number {
    return this.entries.length;
  }
}

export const logHistory = new LogHistory();

export default { LogHistory, logHistory };
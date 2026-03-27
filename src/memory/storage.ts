import * as fs from 'fs/promises';
import * as path from 'path';
import * as os from 'os';

export class MemoryStore {
  private basePath: string;

  constructor(basePath?: string) {
    this.basePath = basePath || path.join(os.homedir(), '.config', 'ubuntu-ai-agent', 'memory');
  }

  private async ensureDir(): Promise<void> {
    await fs.mkdir(this.basePath, { recursive: true });
  }

  private getFilePath(key: string): string {
    return path.join(this.basePath, `${key}.json`);
  }

  async save(key: string, data: any): Promise<void> {
    await this.ensureDir();
    const filePath = this.getFilePath(key);
    await fs.writeFile(filePath, JSON.stringify(data, null, 2));
  }

  async load<T>(key: string): Promise<T | null> {
    try {
      const filePath = this.getFilePath(key);
      const content = await fs.readFile(filePath, 'utf-8');
      return JSON.parse(content) as T;
    } catch (err: any) {
      if (err.code === 'ENOENT') {
        return null;
      }
      throw err;
    }
  }

  async delete(key: string): Promise<void> {
    const filePath = this.getFilePath(key);
    await fs.unlink(filePath);
  }

  async list(prefix?: string): Promise<string[]> {
    await this.ensureDir();
    const files = await fs.readdir(this.basePath);
    return files
      .filter(f => f.endsWith('.json'))
      .map(f => f.replace('.json', ''))
      .filter(k => !prefix || k.startsWith(prefix));
  }

  async clearAll(): Promise<void> {
    await this.ensureDir();
    const files = await fs.readdir(this.basePath);
    await Promise.all(files.map(f => fs.unlink(path.join(this.basePath, f))));
  }

  async clearSession(sessionId: string): Promise<void> {
    await this.delete(`session_${sessionId}`);
    await this.delete(`history_${sessionId}`);
  }
}

export default MemoryStore;
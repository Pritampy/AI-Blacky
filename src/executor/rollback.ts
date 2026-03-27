import { FileSystemExecutor } from './filesystem.js';

export interface ReverseAction {
  type: string;
  data: any;
}

export interface RollbackResult {
  success: boolean;
  reverted: number;
  errors: Error[];
}

export class RollbackManager {
  private actions: { action: any; reverse: ReverseAction }[] = [];
  private fs: FileSystemExecutor;

  constructor() {
    this.fs = new FileSystemExecutor({ allowDangerous: true });
  }

  recordAction(action: any, reverse: ReverseAction): void {
    this.actions.push({ action, reverse });
  }

  async rollback(): Promise<RollbackResult> {
    const errors: Error[] = [];
    let reverted = 0;

    for (let i = this.actions.length - 1; i >= 0; i--) {
      const { reverse } = this.actions[i];
      
      try {
        await this.executeReverse(reverse);
        reverted++;
      } catch (err) {
        errors.push(err as Error);
      }
    }

    this.clear();

    return {
      success: errors.length === 0,
      reverted,
      errors,
    };
  }

  private async executeReverse(reverse: ReverseAction): Promise<void> {
    switch (reverse.type) {
      case 'delete':
        if (reverse.data.isDirectory) {
          await this.fs.mkdir(reverse.data.path);
        } else {
          await this.fs.write(reverse.data.path, reverse.data.content || '');
        }
        break;
      
      case 'write':
        if (reverse.data.existed) {
          await this.fs.write(reverse.data.path, reverse.data.originalContent);
        } else {
          await this.fs.delete(reverse.data.path);
        }
        break;
      
      case 'move':
        await this.fs.move(reverse.data.to, reverse.data.from);
        break;
      
      case 'mkdir':
        await this.fs.delete(reverse.data.path);
        break;
    }
  }

  clear(): void {
    this.actions = [];
  }

  size(): number {
    return this.actions.length;
  }
}

export default RollbackManager;
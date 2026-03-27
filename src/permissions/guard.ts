import { CommandWhitelist } from './whitelist.js';
import { SandboxExecutor } from './sandbox.js';
import { ScopeManager } from './scopes.js';
import { checkPermission, PermissionLevel } from './levels.js';
import { loadPermissions, PermissionConfig } from './config.js';

export interface PermissionResult {
  allowed: boolean;
  reason?: string;
  category?: string;
}

export class PermissionGuard {
  private whitelist: CommandWhitelist;
  private sandbox: SandboxExecutor;
  private scopes: ScopeManager;
  private config: PermissionConfig;
  private enabled: boolean;

  constructor() {
    this.whitelist = new CommandWhitelist();
    this.sandbox = new SandboxExecutor();
    this.scopes = new ScopeManager();
    this.enabled = false;
    this.config = {
      level: 'execute',
      allowedCategories: ['file', 'system', 'all'],
      allowedCommands: [],
      blockedCommands: ['rm -rf', 'dd', 'mkfs', 'fdisk'],
      allowedDirs: [],
      sandbox: { enabled: false, timeout: 30000, memoryLimit: 512 * 1024 * 1024 },
    };
  }

  async init(): Promise<void> {
    this.config = await loadPermissions();
    this.enabled = true;
    this.sandbox = new SandboxExecutor({
      timeout: this.config.sandbox.timeout,
      memoryLimit: this.config.sandbox.memoryLimit,
      allowedDirs: this.config.allowedDirs,
    });
  }

  async check(command: string, args: string[] = [], targetPath?: string): Promise<PermissionResult> {
    if (!this.enabled) {
      return { allowed: true };
    }

    if (!checkPermission(this.config.level, 'execute_command')) {
      return { allowed: false, reason: `Permission level ${this.config.level} too low` };
    }

    if (this.config.blockedCommands.some(blocked => command.includes(blocked))) {
      return { allowed: false, reason: `Command ${command} is blocked` };
    }

    const category = this.whitelist.getCategory(command);
    if (category && !this.config.allowedCategories.includes(category)) {
      return { allowed: false, reason: `Category ${category} not allowed`, category };
    }

    if (targetPath) {
      if (!this.scopes.canAccess(targetPath, 'execute')) {
        return { allowed: false, reason: `Path ${targetPath} not in allowed scopes` };
      }
    }

    return { allowed: true };
  }

  wrapExecutor(executor: Function): Function {
    return async (...args: any[]) => {
      const command = args[0];
      const checkResult = await this.check(command);
      
      if (!checkResult.allowed) {
        throw new Error(`Permission denied: ${checkResult.reason}`);
      }

      return executor(...args);
    };
  }

  getConfig(): PermissionConfig {
    return { ...this.config };
  }

  async updateConfig(config: Partial<PermissionConfig>): Promise<void> {
    this.config = { ...this.config, ...config };
  }
}

export default PermissionGuard;
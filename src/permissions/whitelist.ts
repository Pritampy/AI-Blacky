export type CommandCategory = 'file' | 'system' | 'network' | 'process' | 'all';

export interface WhitelistEntry {
  commands: string[];
  description: string;
}

const DEFAULT_WHITELIST: Record<CommandCategory, WhitelistEntry> = {
  file: {
    commands: ['ls', 'cat', 'cd', 'pwd', 'mkdir', 'rmdir', 'cp', 'mv', 'touch', 'chmod', 'chown', 'find', 'grep', 'head', 'tail', 'wc'],
    description: 'File operations',
  },
  system: {
    commands: ['ps', 'top', 'df', 'du', 'free', 'uptime', 'uname', 'whoami', 'id', 'groups', 'env', 'date', 'cal'],
    description: 'System info commands',
  },
  network: {
    commands: ['ping', 'curl', 'wget', 'ip', 'ss', 'netstat', 'hostname', 'nslookup', 'dig'],
    description: 'Network operations',
  },
  process: {
    commands: ['kill', 'killall', 'pkill', 'nice', 'renice'],
    description: 'Process management',
  },
  all: {
    commands: ['echo', 'true', 'false', 'which', 'type', 'printf', 'test'],
    description: 'Utility commands',
  },
};

export class CommandWhitelist {
  private categories: Map<CommandCategory, Set<string>>;
  private customCommands: Map<string, CommandCategory>;

  constructor() {
    this.categories = new Map();
    this.customCommands = new Map();
    
    for (const [category, entry] of Object.entries(DEFAULT_WHITELIST)) {
      this.categories.set(category as CommandCategory, new Set(entry.commands));
    }
  }

  add(category: CommandCategory, commands: string[]): void {
    const existing = this.categories.get(category) || new Set();
    commands.forEach(cmd => existing.add(cmd));
    this.categories.set(category, existing);
  }

  addCustom(command: string, category: CommandCategory): void {
    this.customCommands.set(command, category);
  }

  isAllowed(command: string, category?: CommandCategory): boolean {
    if (category) {
      const commands = this.categories.get(category);
      return commands?.has(command) || false;
    }
    
    for (const [, commands] of this.categories) {
      if (commands.has(command)) {
        return true;
      }
    }
    
    return this.customCommands.has(command);
  }

  getAllowedCommands(category: CommandCategory): string[] {
    return Array.from(this.categories.get(category) || []);
  }

  getCategory(command: string): CommandCategory | null {
    if (this.customCommands.has(command)) {
      return this.customCommands.get(command) || null;
    }
    
    for (const [category, commands] of this.categories) {
      if (commands.has(command)) {
        return category;
      }
    }
    
    return null;
  }

  getAllCategories(): CommandCategory[] {
    return Array.from(this.categories.keys());
  }
}

export default CommandWhitelist;
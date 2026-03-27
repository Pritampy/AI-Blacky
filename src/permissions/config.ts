import { PermissionLevel } from './levels.js';
import { CommandCategory } from './whitelist.js';
import * as fs from 'fs/promises';
import * as path from 'path';
import * as os from 'os';

export interface PermissionConfig {
  level: PermissionLevel;
  allowedCategories: CommandCategory[];
  allowedCommands: string[];
  blockedCommands: string[];
  allowedDirs: string[];
  sandbox: {
    enabled: boolean;
    timeout: number;
    memoryLimit: number;
  };
}

const DEFAULT_CONFIG: PermissionConfig = {
  level: 'execute',
  allowedCategories: ['file', 'system', 'all'],
  allowedCommands: [],
  blockedCommands: ['rm -rf', 'dd', 'mkfs', 'fdisk', 'parted'],
  allowedDirs: [os.homedir(), '/tmp'],
  sandbox: {
    enabled: false,
    timeout: 30000,
    memoryLimit: 512 * 1024 * 1024,
  },
};

function getConfigPath(): string {
  return path.join(os.homedir(), '.config', 'ubuntu-ai-agent', 'permissions.json');
}

export async function loadPermissions(): Promise<PermissionConfig> {
  try {
    const configPath = getConfigPath();
    const data = await fs.readFile(configPath, 'utf-8');
    const loaded = JSON.parse(data);
    return { ...DEFAULT_CONFIG, ...loaded };
  } catch {
    return { ...DEFAULT_CONFIG };
  }
}

export async function savePermissions(config: PermissionConfig): Promise<void> {
  const configPath = getConfigPath();
  const dir = path.dirname(configPath);
  await fs.mkdir(dir, { recursive: true });
  await fs.writeFile(configPath, JSON.stringify(config, null, 2));
}

export async function resetPermissions(): Promise<PermissionConfig> {
  await savePermissions(DEFAULT_CONFIG);
  return { ...DEFAULT_CONFIG };
}

export default { loadPermissions, savePermissions, resetPermissions };
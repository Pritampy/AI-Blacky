import { promises as fs } from 'fs';
import * as path from 'path';
import * as os from 'os';
import type { LLMProvider } from '../ai/client.js';

export interface Config {
  apiKey?: string;
  provider?: LLMProvider;
  model?: string;
  fastModel?: string;
  codingModel?: string;
  logLevel?: string;
  timeout?: number;
  showFreeModelsOnly?: boolean;
}

export const DEFAULT_CONFIG: Config = {
  provider: 'openrouter',
  model: 'mistralai/mistral-7b-instruct',
  logLevel: 'info',
  timeout: 30000,
};

export function getConfigPath(): string {
  const home = os.homedir();
  return path.join(home, '.config', 'ubuntu-ai-agent', 'config.json');
}

export async function ensureConfigDir(): Promise<void> {
  const configPath = getConfigPath();
  const dir = path.dirname(configPath);
  await fs.mkdir(dir, { recursive: true });
}

export async function loadConfig(): Promise<Config> {
  try {
    const configPath = getConfigPath();
    const data = await fs.readFile(configPath, 'utf-8');
    const loaded = JSON.parse(data);
    return { ...DEFAULT_CONFIG, ...loaded };
  } catch {
    return { ...DEFAULT_CONFIG };
  }
}

export async function saveConfig(config: Config): Promise<void> {
  await ensureConfigDir();
  const configPath = getConfigPath();
  await fs.writeFile(configPath, JSON.stringify(config, null, 2));
}

export default { getConfigPath, ensureConfigDir, loadConfig, saveConfig, DEFAULT_CONFIG };
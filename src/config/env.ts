import { Config } from './file.js';
import type { LLMProvider } from '../ai/client.js';

const ENV_VAR_MAP: Record<string, keyof Config> = {
  MODEL: 'model',
  LOG_LEVEL: 'logLevel',
  TIMEOUT: 'timeout',
};

export function loadFromEnv(): Partial<Config> {
  const config: Partial<Config> = {};

  if (process.env.NVIDIA_API_KEY) {
    config.apiKey = process.env.NVIDIA_API_KEY;
    config.provider = 'nvidia' as LLMProvider;
    config.model = process.env.MODEL || 'ai-llama-3-1-70b-instruct';
  } else if (process.env.OPENROUTER_API_KEY) {
    config.apiKey = process.env.OPENROUTER_API_KEY;
    config.provider = 'openrouter' as LLMProvider;
  }

  for (const [envVar, configKey] of Object.entries(ENV_VAR_MAP)) {
    const value = process.env[envVar];
    if (value !== undefined) {
      if (configKey === 'timeout') {
        (config as any)[configKey] = parseInt(value, 10);
      } else {
        (config as any)[configKey] = value;
      }
    }
  }

  return config;
}

export function mergeConfig(base: Config, overrides: Partial<Config>): Config {
  return { ...base, ...overrides };
}

export default { loadFromEnv, mergeConfig };

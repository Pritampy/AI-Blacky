import { loadConfig, saveConfig, Config } from './file.js';
import { loadFromEnv, mergeConfig } from './env.js';

export async function getApiKey(): Promise<string> {
  const envKey = process.env.OPENROUTER_API_KEY;
  if (envKey) {
    return envKey;
  }

  const config = await loadConfig();
  if (config.apiKey) {
    return config.apiKey;
  }

  throw new Error(
    'OpenRouter API key not found. Set OPENROUTER_API_KEY environment variable or run: ubuntu-ai-agent config set-api-key <key>'
  );
}

export async function setApiKey(key: string): Promise<void> {
  const config = await loadConfig();
  config.apiKey = key;
  await saveConfig(config);
  console.log('API key saved to config file');
}

export async function validateApiKey(key: string): Promise<boolean> {
  try {
    const { OpenRouter } = await import('@openrouter/sdk');
    const client = new OpenRouter({ apiKey: key });
    await client.chat.completions.create({
      model: 'mistralai/mistral-7b-instruct',
      messages: [{ role: 'user', content: 'test' }],
    });
    return true;
  } catch {
    return false;
  }
}

export function maskApiKey(key: string): string {
  if (key.length <= 8) {
    return '****';
  }
  return key.substring(0, 4) + '****' + key.substring(key.length - 4);
}

export default { getApiKey, setApiKey, validateApiKey, maskApiKey };
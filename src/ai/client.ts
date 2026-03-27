export interface Message {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface Response {
  content: string;
  usage: Usage;
  model: string;
}

export interface Usage {
  prompt_tokens: number;
  completion_tokens: number;
  total_tokens: number;
}

export type LLMProvider = 'openrouter' | 'nvidia';

export interface LLMClientConfig {
  provider?: LLMProvider;
  apiKey?: string;
  baseURL?: string;
  defaultModel?: string;
}

export class LLMClient {
  private apiKey: string;
  private provider: LLMProvider;
  private baseURL: string;
  private defaultModel = 'meta/llama-3.1-70b-instruct';
  private abortController: AbortController | null = null;

  constructor(config?: LLMClientConfig) {
    this.provider = config?.provider || this.detectProvider(config?.apiKey);
    this.apiKey = config?.apiKey || this.getApiKey(this.provider);
    this.baseURL = config?.baseURL || this.getBaseURL(this.provider);
    
    if (config?.defaultModel) {
      this.defaultModel = config.defaultModel;
    }

    if (!this.apiKey) {
      throw new Error(`${this.getProviderName(this.provider)} API key not provided. Set ${this.getEnvVarName(this.provider)} environment variable.`);
    }
  }

  private detectProvider(apiKey?: string): LLMProvider {
    if (apiKey?.startsWith('nvapi-')) return 'nvidia';
    if (apiKey?.startsWith('sk-or-')) return 'openrouter';
    if (process.env.NVIDIA_API_KEY?.startsWith('nvapi-')) return 'nvidia';
    if (process.env.OPENROUTER_API_KEY?.startsWith('sk-or-')) return 'openrouter';
    return 'openrouter';
  }

  private getApiKey(provider: LLMProvider): string {
    if (provider === 'nvidia') {
      return process.env.NVIDIA_API_KEY || '';
    }
    return process.env.OPENROUTER_API_KEY || '';
  }

  private getBaseURL(provider: LLMProvider): string {
    if (provider === 'nvidia') {
      return 'https://integrate.api.nvidia.com/v1';
    }
    return 'https://openrouter.ai/api/v1';
  }

  private getProviderName(provider: LLMProvider): string {
    return provider === 'nvidia' ? 'NVIDIA' : 'OpenRouter';
  }

  private getEnvVarName(provider: LLMProvider): string {
    return provider === 'nvidia' ? 'NVIDIA_API_KEY' : 'OPENROUTER_API_KEY';
  }

  async chat(messages: Message[], modelId?: string, retries = 1): Promise<Response> {
    this.abortController?.abort();
    this.abortController = new AbortController();

    const model = modelId || this.defaultModel;
    const effectiveModel = model;

    for (let attempt = 0; attempt <= retries; attempt++) {
      try {
        const response = await fetch(`${this.baseURL}/chat/completions`, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${this.apiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            model: effectiveModel,
            messages: messages,
            temperature: 0.3,
            max_tokens: 1024,
          }),
          signal: this.abortController.signal,
        });

        if (!response.ok) {
          const error = await response.text();
          throw new Error(`${this.getProviderName(this.provider)} API error: ${response.status} ${error}`);
        }

        const result: any = await response.json();

        const choice = result.choices?.[0] || {};
        const usage = result.usage || {};

        return {
          content: choice.message?.content || '',
          usage: {
            prompt_tokens: usage.prompt_tokens || 0,
            completion_tokens: usage.completion_tokens || 0,
            total_tokens: usage.total_tokens || 0,
          },
          model: result.model || effectiveModel,
        };
      } catch (err: any) {
        if (err.name === 'AbortError') {
          throw new Error('Request was cancelled.');
        }
        if (attempt < retries && !err.message?.includes('API error')) {
          await new Promise((r) => setTimeout(r, 500 * (attempt + 1)));
          continue;
        }
        throw err;
      }
    }

    throw new Error('Chat request failed after retries.');
  }

  setModel(modelId: string) {
    this.defaultModel = modelId;
  }

  getModel() {
    return this.defaultModel;
  }

  getProvider(): LLMProvider {
    return this.provider;
  }

  destroy() {
    this.abortController?.abort();
    this.abortController = null;
  }
}

export async function chat(messages: Message[], apiKey?: string, provider?: LLMProvider): Promise<Response> {
  const client = new LLMClient({ apiKey, provider });
  return client.chat(messages);
}

export default LLMClient;

export const OpenRouterClient = LLMClient;
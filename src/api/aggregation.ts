import { CircuitBreaker } from './circuit-breaker.js';
import { Message, Response } from '../ai/client.js';

interface Provider {
  name: string;
  client: any;
  circuitBreaker: CircuitBreaker;
}

export class ApiAggregator {
  private providers: Map<string, Provider> = new Map();
  private currentProvider: string | null = null;

  addProvider(name: string, client: any): void {
    this.providers.set(name, {
      name,
      client,
      circuitBreaker: new CircuitBreaker(),
    });
    
    if (!this.currentProvider) {
      this.currentProvider = name;
    }
  }

  getProvider(name: string): any {
    return this.providers.get(name)?.client;
  }

  async request(messages: Message[]): Promise<Response> {
    if (!this.currentProvider) {
      throw new Error('No providers configured');
    }

    const providerNames = Array.from(this.providers.keys());
    let lastError: Error | null = null;

    for (const name of providerNames) {
      const provider = this.providers.get(name)!;

      if (provider.circuitBreaker.getState() === 'open') {
        continue;
      }

      try {
        const response = await provider.circuitBreaker.execute(() =>
          provider.client.chat(messages)
        ) as Response;
        this.currentProvider = name;
        return response;
      } catch (err) {
        lastError = err as Error;
        console.warn(`Provider ${name} failed:`, (err as Error).message);
      }
    }

    throw lastError || new Error('All providers failed');
  }

  getCurrentProvider(): string | null {
    return this.currentProvider;
  }

  listProviders(): string[] {
    return Array.from(this.providers.keys());
  }

  removeProvider(name: string): void {
    this.providers.delete(name);
    if (this.currentProvider === name) {
      this.currentProvider = this.providers.keys().next().value || null;
    }
  }
}

export default ApiAggregator;
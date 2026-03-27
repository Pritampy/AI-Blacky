export interface TokenUsage {
  prompt: number;
  completion: number;
  total: number;
}

export class TokenTracker {
  private usage: TokenUsage = { prompt: 0, completion: 0, total: 0 };
  private requestCount = 0;

  addUsage(usage: { prompt_tokens: number; completion_tokens: number; total_tokens: number }) {
    this.usage.prompt += usage.prompt_tokens;
    this.usage.completion += usage.completion_tokens;
    this.usage.total += usage.total_tokens;
    this.requestCount++;
  }

  getUsage(): TokenUsage {
    return { ...this.usage };
  }

  getRequestCount(): number {
    return this.requestCount;
  }

  getCost(usdPerToken: number = 0.00001): number {
    return this.usage.total * usdPerToken;
  }

  reset(): void {
    this.usage = { prompt: 0, completion: 0, total: 0 };
    this.requestCount = 0;
  }

  getAveragePerRequest(): number {
    return this.requestCount > 0 ? this.usage.total / this.requestCount : 0;
  }
}

export function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4);
}

export function estimateMessagesTokens(messages: { role: string; content: string }[]): number {
  const overheadPerMessage = 4;
  return messages.reduce((total, msg) => {
    return total + estimateTokens(msg.content) + overheadPerMessage;
  }, 0);
}

export default { TokenTracker, estimateTokens, estimateMessagesTokens };
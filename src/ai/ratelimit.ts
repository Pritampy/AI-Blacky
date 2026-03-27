export class RateLimiter {
  private maxRequests: number;
  private windowMs: number;
  private requests: number[] = [];

  constructor(maxRequests = 10, windowMs = 60000) {
    this.maxRequests = maxRequests;
    this.windowMs = windowMs;
  }

  async acquire(): Promise<void> {
    const now = Date.now();
    this.requests = this.requests.filter(t => now - t < this.windowMs);

    if (this.requests.length >= this.maxRequests) {
      const waitTime = this.windowMs - (now - this.requests[0]);
      if (waitTime > 0) {
        await this.sleep(waitTime);
      }
      return this.acquire();
    }

    this.requests.push(now);
  }

  getWaitTime(): number {
    if (this.requests.length === 0) return 0;
    const oldest = this.requests[0];
    return Math.max(0, this.windowMs - (Date.now() - oldest));
  }

  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

export interface RetryOptions {
  maxRetries?: number;
  backoffMs?: number;
  exponentialBackoff?: boolean;
  retryableStatuses?: number[];
}

const defaultRetryOptions: RetryOptions = {
  maxRetries: 3,
  backoffMs: 1000,
  exponentialBackoff: true,
  retryableStatuses: [429, 500, 502, 503, 504],
};

export async function withRetry<T>(
  fn: () => Promise<T>,
  options: RetryOptions = {}
): Promise<T> {
  const opts = { ...defaultRetryOptions, ...options };
  let lastError: Error | undefined;

  for (let attempt = 0; attempt <= opts.maxRetries!; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error as Error;

      if (attempt < opts.maxRetries!) {
        const shouldRetry = opts.retryableStatuses!.some(
          status => error.message?.includes(String(status)) || (error as any).status === status
        );

        if (!shouldRetry && !(error as any).status) {
          throw error;
        }

        const delay = opts.exponentialBackoff
          ? opts.backoffMs! * Math.pow(2, attempt)
          : opts.backoffMs;

        await new Promise(resolve => setTimeout(resolve, delay));
      }
    }
  }

  throw lastError;
}

export default { RateLimiter, withRetry };
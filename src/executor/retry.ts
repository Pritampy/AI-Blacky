export interface RetryOptions {
  maxAttempts?: number;
  backoffMs?: number;
  exponential?: boolean;
  retryableErrors?: string[];
}

const DEFAULT_RETRY_OPTS: RetryOptions = {
  maxAttempts: 3,
  backoffMs: 1000,
  exponential: true,
  retryableErrors: [
    'ECONNREFUSED',
    'ETIMEDOUT',
    'ENOTFOUND',
    'ECONNRESET',
    '429',
    '500',
    '502',
    '503',
    '504',
  ],
};

export async function withRetry<T>(
  fn: () => Promise<T>,
  options: RetryOptions = {}
): Promise<T> {
  const opts = { ...DEFAULT_RETRY_OPTS, ...options };
  let lastError: Error | undefined;

  for (let attempt = 1; attempt <= opts.maxAttempts!; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastError = err as Error;
      const errorCode = (err as any).code || (err as any).status?.toString() || '';
      
      if (!opts.retryableErrors!.includes(errorCode)) {
        throw err;
      }

      if (attempt < opts.maxAttempts!) {
        const delay = opts.exponential 
          ? opts.backoffMs! * Math.pow(2, attempt - 1)
          : opts.backoffMs;
        
        await new Promise(resolve => setTimeout(resolve, delay));
      }
    }
  }

  throw lastError;
}

export default { withRetry };
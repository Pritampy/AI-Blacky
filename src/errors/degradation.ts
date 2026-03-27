export type FallbackStrategy = 'skip' | 'retry' | 'default' | 'error';

export interface DegradationResult<T> {
  success: boolean;
  value?: T;
  error?: Error;
  skipped: boolean;
}

export function handlePartialFailure<T>(
  context: string,
  error: Error,
  strategy: FallbackStrategy
): DegradationResult<T> {
  switch (strategy) {
    case 'skip':
      console.warn(`[${context}] Operation skipped due to error: ${error.message}`);
      return { success: true, skipped: true };

    case 'retry':
      console.warn(`[${context}] Retrying after error: ${error.message}`);
      return { success: false, error, skipped: false };

    case 'default':
      console.warn(`[${context}] Using default value after error: ${error.message}`);
      return { success: true, value: undefined as T, skipped: false };

    case 'error':
      console.error(`[${context}] Critical error: ${error.message}`);
      return { success: false, error, skipped: false };
  }
}

export async function withFallback<T>(
  fn: () => Promise<T>,
  fallback: T,
  strategy: FallbackStrategy = 'default'
): Promise<T> {
  try {
    return await fn();
  } catch (error) {
    const result = handlePartialFailure<T>('withFallback', error as Error, strategy);
    if (result.success && result.value !== undefined) {
      return result.value;
    }
    if (strategy === 'skip' || strategy === 'default') {
      return fallback;
    }
    throw error;
  }
}

export default { handlePartialFailure, withFallback };
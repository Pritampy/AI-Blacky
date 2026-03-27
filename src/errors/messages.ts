export type ErrorType = 'api' | 'config' | 'execution' | 'timeout' | 'permission' | 'validation' | 'unknown';

export interface FormattedError {
  type: ErrorType;
  title: string;
  message: string;
  suggestion?: string;
}

const ERROR_MESSAGE_MAP: Record<string, { type: ErrorType; title: string; message: string; suggestion?: string }> = {
  ENOENT: {
    type: 'config',
    title: 'File Not Found',
    message: 'The specified file or directory does not exist.',
    suggestion: 'Check if the path is correct and try again.',
  },
  EACCES: {
    type: 'permission',
    title: 'Permission Denied',
    message: 'You do not have permission to perform this operation.',
    suggestion: 'Check file permissions or run with elevated privileges if needed.',
  },
  ECONNREFUSED: {
    type: 'api',
    title: 'Connection Refused',
    message: 'Could not connect to the API server.',
    suggestion: 'Check your internet connection and verify the API endpoint.',
  },
  ETIMEDOUT: {
    type: 'timeout',
    title: 'Request Timeout',
    message: 'The request took too long to complete.',
    suggestion: 'Try again or increase the timeout value in settings.',
  },
  ENOTFOUND: {
    type: 'api',
    title: 'Host Not Found',
    message: 'Could not resolve the API hostname.',
    suggestion: 'Check your internet connection and DNS settings.',
  },
  401: {
    type: 'api',
    title: 'Authentication Failed',
    message: 'Invalid or expired API key.',
    suggestion: 'Check your API key or generate a new one from the dashboard.',
  },
  429: {
    type: 'api',
    title: 'Rate Limited',
    message: 'Too many requests. Please wait before trying again.',
    suggestion: 'Reduce request frequency or upgrade your plan.',
  },
  500: {
    type: 'api',
    title: 'Server Error',
    message: 'The API server encountered an error.',
    suggestion: 'Try again later or use a different model.',
  },
  503: {
    type: 'api',
    title: 'Service Unavailable',
    message: 'The API service is temporarily unavailable.',
    suggestion: 'Try again in a few moments.',
  },
};

export function formatError(error: Error): FormattedError {
  const code = (error as any).code || error.message;
  const mapped = ERROR_MESSAGE_MAP[code];

  if (mapped) {
    return {
      type: mapped.type,
      title: mapped.title,
      message: mapped.message,
      suggestion: mapped.suggestion,
    };
  }

  return {
    type: 'unknown',
    title: 'Error',
    message: error.message,
    suggestion: 'Try running with --debug for more information.',
  };
}

export function getErrorMessage(error: Error): string {
  const formatted = formatError(error);
  return `${formatted.title}: ${formatted.message}`;
}

export default { formatError, getErrorMessage };
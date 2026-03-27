export function isDebugMode(): boolean {
  return !!process.env.DEBUG || !!process.env.NODE_ENV?.includes('dev');
}

export function formatWithStack(error: Error, isDebug: boolean): string {
  if (isDebug) {
    return `${error.message}\n${error.stack}`;
  }
  return error.message;
}

export function setupErrorHandlers(): void {
  const debug = isDebugMode();

  process.on('uncaughtException', (error) => {
    if (debug) {
      console.error('Uncaught Exception:', error);
    } else {
      console.error('An unexpected error occurred.');
      console.error('Run with DEBUG=1 for detailed error information.');
    }
    process.exit(1);
  });

  process.on('unhandledRejection', (reason, promise) => {
    const error = reason instanceof Error ? reason : new Error(String(reason));
    if (debug) {
      console.error('Unhandled Rejection:', error);
    } else {
      console.error('An unexpected error occurred.');
      console.error('Run with DEBUG=1 for detailed error information.');
    }
    process.exit(1);
  });
}

export default { isDebugMode, formatWithStack, setupErrorHandlers };
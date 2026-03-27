import { logger } from './logger.js';

export interface AuditEntry {
  timestamp: string;
  type: 'input' | 'action' | 'result' | 'error';
  data: any;
}

function createEntry(type: AuditEntry['type'], data: any): AuditEntry {
  return {
    timestamp: new Date().toISOString(),
    type,
    data,
  };
}

export function logUserInput(input: string): void {
  const entry = createEntry('input', { input });
  logger.info(entry, 'User input received');
}

export function logAction(action: any): void {
  const entry = createEntry('action', action);
  logger.info(entry, 'Action executed');
}

export function logResult(result: any): void {
  const entry = createEntry('result', result);
  logger.info(entry, 'Command result');
}

export function logError(error: Error): void {
  const entry = createEntry('error', {
    message: error.message,
    stack: error.stack,
  });
  logger.error(entry, 'Error occurred');
}

export default { logUserInput, logAction, logResult, logError };
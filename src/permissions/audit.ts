import { PermissionResult } from './guard.js';

export interface PermissionAuditLog {
  timestamp: string;
  command: string;
  result: PermissionResult;
  user?: string;
}

const auditLogs: PermissionAuditLog[] = [];

export function logPermissionCheck(command: string, result: PermissionResult): void {
  const entry: PermissionAuditLog = {
    timestamp: new Date().toISOString(),
    command,
    result,
    user: process.env.USER,
  };
  
  auditLogs.push(entry);
  
  if (result.allowed) {
    console.log(`[AUDIT] PERMIT: ${command}`);
  } else {
    console.warn(`[AUDIT] DENY: ${command} - ${result.reason}`);
  }
}

export function getAuditLogs(limit?: number): PermissionAuditLog[] {
  if (limit) {
    return auditLogs.slice(-limit);
  }
  return [...auditLogs];
}

export function clearAuditLogs(): void {
  auditLogs.length = 0;
}

export function getDeniedCount(): number {
  return auditLogs.filter(log => !log.result.allowed).length;
}

export default { logPermissionCheck, getAuditLogs, clearAuditLogs, getDeniedCount };
import { RiskLevel } from './detect.js';

export interface ConfirmationLog {
  timestamp: string;
  command: string;
  risk: RiskLevel;
  decision: boolean;
  reason?: string;
}

const logs: ConfirmationLog[] = [];

export function logConfirmationDecision(decision: ConfirmationLog): void {
  logs.push(decision);
  
  const level = decision.decision ? 'warn' : 'info';
  const outcome = decision.decision ? 'CONFIRMED' : 'REJECTED';
  
  console.log(`[${decision.timestamp}] ${outcome} | Risk: ${decision.risk} | Command: ${decision.command}`);
  if (decision.reason) {
    console.log(`  User reason: ${decision.reason}`);
  }
}

export function getDecisionLogs(): ConfirmationLog[] {
  return [...logs];
}

export default { logConfirmationDecision, getDecisionLogs };
import { RiskLevel } from './detect.js';

export interface ConfirmationOptions {
  command: string;
  risk: RiskLevel;
  description: string;
}

const RISK_ICONS: Record<RiskLevel, string> = {
  none: '✓',
  low: '⚠',
  medium: '⚠',
  high: '✗',
  critical: '⛔',
};

function prompt(): Promise<string> {
  return new Promise((resolve) => {
    const readline = require('readline');
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stdout,
    });
    rl.question('> ', (answer: string) => {
      rl.close();
      resolve(answer.trim().toLowerCase());
    });
  });
}

export async function requestConfirmation(options: ConfirmationOptions): Promise<boolean> {
  const { command, risk, description } = options;

  console.log('\n' + '='.repeat(50));
  console.log(`${RISK_ICONS[risk]} WARNING: Risk Level = ${risk.toUpperCase()}`);
  console.log('='.repeat(50));
  console.log(`Command: ${command}`);
  console.log(`Reason: ${description}`);
  console.log('-'.repeat(50));

  if (risk === 'critical') {
    console.log('⚠ This is a CRITICAL operation. Type "yes" to confirm.\n');
  }

  while (true) {
    const response = await prompt();

    if (risk === 'critical') {
      if (response === 'yes') {
        return true;
      }
      if (response === 'no') {
        return false;
      }
    } else {
      if (response === 'yes' || response === 'y') {
        return true;
      }
      if (response === 'no' || response === 'n') {
        return false;
      }
    }

    console.log('Please answer: yes/y/no/n');
  }
}

export default { requestConfirmation };
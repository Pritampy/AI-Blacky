export type RiskLevel = 'none' | 'low' | 'medium' | 'high' | 'critical';

export interface DangerousPattern {
  pattern: RegExp;
  risk: RiskLevel;
  description: string;
}

const DANGEROUS_PATTERNS: DangerousPattern[] = [
  { pattern: /^rm\s+-rf\s+\/?$/, risk: 'critical', description: 'Recursive force delete from root' },
  { pattern: /^dd\s+if=/, risk: 'critical', description: 'Direct disk write operation' },
  { pattern: /^:\(\)\{:\|:&\}:;/, risk: 'critical', description: 'Fork bomb detected' },
  { pattern: /^mkfs/, risk: 'critical', description: 'Filesystem format command' },
  { pattern: /^fdisk/, risk: 'critical', description: 'Disk partition utility' },
  { pattern: /^parted/, risk: 'critical', description: 'Partition editor' },
  { pattern: /^rm\s+-rf\s+/, risk: 'high', description: 'Recursive force delete' },
  { pattern: /^sudo\s+rm/, risk: 'high', description: 'Delete with elevated privileges' },
  { pattern: /^apt\s+remove/, risk: 'high', description: 'Package removal' },
  { pattern: /^apt-get\s+remove/, risk: 'high', description: 'Package removal' },
  { pattern: /^dpkg\s+--remove/, risk: 'high', description: 'Package removal' },
  { pattern: /^deluser/, risk: 'high', description: 'User deletion' },
  { pattern: /^userdel/, risk: 'high', description: 'User deletion' },
  { pattern: /^sudo\s+/, risk: 'medium', description: 'Elevated privileges' },
  { pattern: /^chmod\s+777/, risk: 'medium', description: 'World-writable permissions' },
  { pattern: /^>\s*\//, risk: 'medium', description: 'File redirection to root' },
  { pattern: /^kill\s+-9/, risk: 'medium', description: 'Force kill process' },
  { pattern: /^\s*curl\s+.*\|\s*sh/, risk: 'low', description: 'Remote script execution' },
  { pattern: /^\s*wget\s+.*-O-/, risk: 'low', description: 'Remote script execution' },
];

export function isDangerous(command: string | string[]): {
  dangerous: boolean;
  risk: RiskLevel;
  reason: string;
} {
  const cmdStr = Array.isArray(command) ? command.join(' ') : command;

  for (const { pattern, risk, description } of DANGEROUS_PATTERNS) {
    if (pattern.test(cmdStr)) {
      return { dangerous: true, risk, reason: description };
    }
  }

  return { dangerous: false, risk: 'none', reason: '' };
}

export function getRiskLevel(command: string | string[]): RiskLevel {
  return isDangerous(command).risk;
}

export default { isDangerous, getRiskLevel };
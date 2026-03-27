import { Intent } from './intent.js';
import { ContextConfig } from './context.js';

export interface Clarification {
  question: string;
  options: string[];
  context: string;
}

const CLARIFICATION_TEMPLATES: Record<string, (intent: Intent) => Clarification> = {
  install: (intent) => ({
    question: `You want to install "${intent.target || 'something'}". Which package specifically?`,
    options: [
      `Install ${intent.target}`,
      `Search for packages named ${intent.target}`,
      `Show installed packages`,
    ],
    context: 'install',
  }),
  check: (intent) => ({
    question: `You want to check "${intent.target || 'something'}". What specifically?`,
    options: [
      `Check status of ${intent.target}`,
      `Check if ${intent.target} is installed`,
      `Show all installed packages`,
    ],
    context: 'check',
  }),
};

export function handleAmbiguity(intent: Intent, context: ContextConfig): Clarification | null {
  if (intent.action === 'unknown' || !intent.target) {
    return {
      question: `You said "${intent.raw}". What would you like to do?`,
      options: [
        'Install a package',
        'Check system status',
        'Run a command',
        'Show information',
      ],
      context: 'general',
    };
  }

  const template = CLARIFICATION_TEMPLATES[intent.action];
  if (template) {
    return template(intent);
  }

  return null;
}

export function selectOption(clarification: Clarification, choice: number): Partial<Intent> {
  const option = clarification.options[choice - 1];
  
  if (!option) {
    return { action: 'unknown', confidence: 0 };
  }

  if (option.includes('install')) {
    return { action: 'install', target: clarification.context, confidence: 0.9 };
  }
  if (option.includes('check') || option.includes('status')) {
    return { action: 'check', target: clarification.context, confidence: 0.9 };
  }
  if (option.includes('run')) {
    return { action: 'run', confidence: 0.9 };
  }
  if (option.includes('show') || option.includes('information')) {
    return { action: 'show', confidence: 0.9 };
  }

  return { action: 'unknown', confidence: 0 };
}

export function generateOptions(intent: Intent): string[] {
  if (!intent.target) {
    return ['Install a package', 'Check system status', 'Run a command', 'Show information'];
  }

  return [
    intent.action + ' ' + intent.target,
    `Search for ${intent.target}`,
    `Show details about ${intent.target}`,
  ];
}

export default { handleAmbiguity, selectOption, generateOptions };
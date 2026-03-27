import { Intent } from './intent.js';

export interface Action {
  id: string;
  type: string;
  command?: string;
  args?: string[];
  description: string;
  depends_on?: string[];
}

const COMMAND_TEMPLATES: Record<string, (target: string, modifiers?: Record<string, any>) => Action> = {
  install: (target, modifiers) => ({
    id: `action-${Date.now()}`,
    type: 'shell',
    command: 'apt',
    args: modifiers?.yes ? ['install', '-y', target] : ['install', target],
    description: `Install ${target}`,
  }),
  update: (_, modifiers) => ({
    id: `action-${Date.now()}`,
    type: 'shell',
    command: 'apt',
    args: modifiers?.yes ? ['update', '-y'] : ['update'],
    description: 'Update package lists',
  }),
  upgrade: (_, modifiers) => ({
    id: `action-${Date.now()}`,
    type: 'shell',
    command: 'apt',
    args: modifiers?.yes ? ['upgrade', '-y'] : ['upgrade'],
    description: 'Upgrade packages',
  }),
  remove: (target, modifiers) => ({
    id: `action-${Date.now()}`,
    type: 'shell',
    command: 'apt',
    args: modifiers?.sudo ? ['remove', target] : ['remove', target],
    description: `Remove ${target}`,
  }),
  check: (target) => ({
    id: `action-${Date.now()}`,
    type: 'shell',
    command: 'dpkg',
    args: ['-s', target],
    description: `Check ${target} status`,
  }),
  list: (target) => ({
    id: `action-${Date.now()}`,
    type: 'shell',
    command: 'dpkg',
    args: ['-l', target || ''],
    description: 'List packages',
  }),
  status: (target) => ({
    id: `action-${Date.now()}`,
    type: 'shell',
    command: 'systemctl',
    args: ['status', target || ''],
    description: `Check status of ${target || 'service'}`,
  }),
  start: (target) => ({
    id: `action-${Date.now()}`,
    type: 'shell',
    command: 'systemctl',
    args: ['start', target],
    description: `Start ${target}`,
  }),
  stop: (target) => ({
    id: `action-${Date.now()}`,
    type: 'shell',
    command: 'systemctl',
    args: ['stop', target],
    description: `Stop ${target}`,
  }),
  run: (target) => ({
    id: `action-${Date.now()}`,
    type: 'shell',
    command: target,
    args: [],
    description: `Run ${target}`,
  }),
};

export function generateActions(intent: Intent): Action[] {
  const template = COMMAND_TEMPLATES[intent.action];
  
  if (!template) {
    return [{
      id: `action-${Date.now()}`,
      type: 'unknown',
      description: `Unknown action: ${intent.action}`,
    }];
  }

  return [template(intent.target || '', intent.modifiers)];
}

export interface ValidationResult {
  valid: boolean;
  error?: string;
}

export function validateAction(action: Action): ValidationResult {
  if (!action.command) {
    return { valid: true };
  }

  const dangerousCommands = ['rm', 'dd', 'mkfs', 'fdisk', ':(){:|:&}:'];
  if (dangerousCommands.includes(action.command)) {
    return {
      valid: false,
      error: `Dangerous command detected: ${action.command}. This will require confirmation.`,
    };
  }

  return { valid: true };
}

export function reorderActions(actions: Action[]): Action[] {
  return actions;
}

export default { generateActions, validateAction, reorderActions };
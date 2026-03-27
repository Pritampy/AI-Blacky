export type PermissionLevel = 'none' | 'read' | 'write' | 'execute' | 'admin';

const LEVEL_HIERARCHY: Record<PermissionLevel, number> = {
  none: 0,
  read: 1,
  write: 2,
  execute: 3,
  admin: 4,
};

const PERMISSION_ACTIONS: Record<string, PermissionLevel[]> = {
  read_file: ['read', 'write', 'execute', 'admin'],
  write_file: ['write', 'execute', 'admin'],
  delete_file: ['admin'],
  execute_command: ['execute', 'admin'],
  system_command: ['admin'],
  network_access: ['admin'],
};

export function checkPermission(level: PermissionLevel, action: string): boolean {
  const requiredLevels = PERMISSION_ACTIONS[action] || ['admin'];
  const userLevel = LEVEL_HIERARCHY[level];

  return requiredLevels.some(required => LEVEL_HIERARCHY[required] <= userLevel);
}

export function getLevelValue(level: PermissionLevel): number {
  return LEVEL_HIERARCHY[level];
}

export function canElevate(from: PermissionLevel, to: PermissionLevel): boolean {
  return LEVEL_HIERARCHY[to] > LEVEL_HIERARCHY[from];
}

export function getDefaultLevel(): PermissionLevel {
  return 'execute';
}

export default { checkPermission, getLevelValue, canElevate, getDefaultLevel };
import * as path from 'path';

export interface Scope {
  path: string;
  permissions: string[];
}

export class ScopeManager {
  private scopes: Map<string, Scope>;

  constructor() {
    this.scopes = new Map();
    this.addScope('~/', ['read', 'write', 'execute']);
    this.addScope('/tmp', ['read', 'write', 'execute']);
  }

  addScope(scopePath: string, permissions: string[]): void {
    const resolved = path.resolve(scopePath.replace('~/', process.env.HOME || '/home/'));
    this.scopes.set(resolved, { path: resolved, permissions });
  }

  canAccess(requestedPath: string, permission: string): boolean {
    const resolved = path.resolve(requestedPath);
    
    for (const [, scope] of this.scopes) {
      if (resolved.startsWith(scope.path) || resolved === scope.path) {
        return scope.permissions.includes(permission) || scope.permissions.includes('all');
      }
    }
    
    return false;
  }

  resolvePath(requestedPath: string): string | null {
    const resolved = path.resolve(requestedPath.replace('~/', process.env.HOME || '/home/'));
    
    for (const [, scope] of this.scopes) {
      if (resolved.startsWith(scope.path) || resolved === scope.path) {
        return resolved;
      }
    }
    
    return null;
  }

  getScope(pathToCheck: string): Scope | null {
    const resolved = path.resolve(pathToCheck);
    
    for (const [, scope] of this.scopes) {
      if (resolved.startsWith(scope.path) || resolved === scope.path) {
        return scope;
      }
    }
    
    return null;
  }

  listScopes(): Scope[] {
    return Array.from(this.scopes.values());
  }

  removeScope(scopePath: string): void {
    const resolved = path.resolve(scopePath);
    this.scopes.delete(resolved);
  }
}

export default ScopeManager;
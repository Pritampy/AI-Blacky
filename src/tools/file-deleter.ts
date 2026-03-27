import { FileSystemExecutor } from '../executor/filesystem.js';

const fs = new FileSystemExecutor();

export interface DeleteOptions {
  force?: boolean;
  recursive?: boolean;
}

const DANGEROUS_PATHS = ['/', '/home', '/root', '/etc', '/var', '/usr'];

export async function deleteFile(path: string, options?: DeleteOptions): Promise<void> {
  const resolved = require('path').resolve(path);
  
  for (const dangerous of DANGEROUS_PATHS) {
    if (resolved === dangerous || resolved.startsWith(dangerous + '/')) {
      throw new Error(`Cannot delete protected path: ${path}`);
    }
  }

  const result = await fs.delete(path, options);
  
  if (!result.success) {
    throw new Error(`Failed to delete ${path}: ${result.error?.message}`);
  }
}

export async function deleteDirectory(path: string, options?: DeleteOptions): Promise<void> {
  const resolved = require('path').resolve(path);
  
  for (const dangerous of DANGEROUS_PATHS) {
    if (resolved === dangerous || resolved.startsWith(dangerous + '/')) {
      throw new Error(`Cannot delete protected path: ${path}`);
    }
  }

  const result = await fs.delete(path, { force: true, ...options });
  
  if (!result.success) {
    throw new Error(`Failed to delete directory ${path}: ${result.error?.message}`);
  }
}

export default { deleteFile, deleteDirectory };
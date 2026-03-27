import { FileSystemExecutor } from '../executor/filesystem.js';

const fs = new FileSystemExecutor();

export interface DirOptions {
  recursive?: boolean;
  mode?: number;
}

export async function createDirectory(path: string, options?: DirOptions): Promise<void> {
  const result = await fs.mkdir(path, options);
  
  if (!result.success) {
    throw new Error(`Failed to create directory ${path}: ${result.error?.message}`);
  }
}

export default { createDirectory };
import { FileSystemExecutor } from '../executor/filesystem.js';

const fs = new FileSystemExecutor();

export interface MoveOptions {
  overwrite?: boolean;
}

export async function moveFile(src: string, dest: string, options?: MoveOptions): Promise<void> {
  const result = await fs.move(src, dest, options);
  
  if (!result.success) {
    throw new Error(`Failed to move ${src} to ${dest}: ${result.error?.message}`);
  }
}

export default { moveFile };
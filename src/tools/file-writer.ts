import { FileSystemExecutor } from '../executor/filesystem.js';

const fs = new FileSystemExecutor();

export interface WriteOptions {
  encoding?: BufferEncoding;
  create?: boolean;
}

export async function writeFile(path: string, content: string, options?: WriteOptions): Promise<void> {
  const result = await fs.write(path, content, options);
  
  if (!result.success) {
    throw new Error(`Failed to write ${path}: ${result.error?.message}`);
  }
}

export async function appendFile(path: string, content: string): Promise<void> {
  const result = await fs.append(path, content);
  
  if (!result.success) {
    throw new Error(`Failed to append to ${path}: ${result.error?.message}`);
  }
}

export default { writeFile, appendFile };
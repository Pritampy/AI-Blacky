import { FileSystemExecutor } from '../executor/filesystem.js';

const fs = new FileSystemExecutor();

export interface ReadOptions {
  encoding?: BufferEncoding;
  maxSize?: number;
}

export interface FileContent {
  content: string | Buffer;
  size: number;
  encoding: string;
}

export async function readFile(path: string, options?: ReadOptions): Promise<FileContent> {
  const result = await fs.read(path, options);
  
  if (!result.success) {
    throw new Error(`Failed to read ${path}: ${result.error?.message}`);
  }

  return {
    content: result.data!,
    size: result.data!.length,
    encoding: options?.encoding || 'utf-8',
  };
}

export default { readFile };
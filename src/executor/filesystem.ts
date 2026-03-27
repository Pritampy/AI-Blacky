import * as fs from 'fs/promises';
import * as path from 'path';
import { isDangerous } from '../safety/detect.js';
import { logAction } from '../logging/audit.js';

export interface FileSystemError {
  code: string;
  message: string;
  path?: string;
}

export interface Result<T> {
  success: boolean;
  data?: T;
  error?: FileSystemError;
}

export interface FileSystemConfig {
  defaultEncoding: BufferEncoding;
  maxFileSize: number;
  allowDangerous: boolean;
}

const DEFAULT_CONFIG: FileSystemConfig = {
  defaultEncoding: 'utf-8',
  maxFileSize: 10 * 1024 * 1024, // 10MB
  allowDangerous: false,
};

export class FileSystemExecutor {
  private config: FileSystemConfig;

  constructor(config: Partial<FileSystemConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
  }

  private toError(err: any, filePath?: string): FileSystemError {
    return {
      code: err.code || 'UNKNOWN',
      message: err.message,
      path: filePath,
    };
  }

  private async validatePath(filePath: string): Promise<string> {
    const resolved = path.resolve(filePath);
    const realPath = await fs.realpath(path.dirname(resolved));
    return path.join(realPath, path.basename(resolved));
  }

  private checkDangerous(filePath: string, operation: string): void {
    if (this.config.allowDangerous) return;
    
    const danger = isDangerous(filePath);
    if (danger.dangerous || operation === 'delete' || operation === 'move') {
      const checkPath = operation === 'delete' ? `rm ${filePath}` : filePath;
      const dangerResult = isDangerous(checkPath);
      if (dangerResult.risk === 'high' || dangerResult.risk === 'critical') {
        throw {
          code: 'DANGEROUS_OPERATION',
          message: `Dangerous ${operation} detected: ${dangerResult.reason}`,
          path: filePath,
        };
      }
    }
  }

  async read(filePath: string, options?: { encoding?: BufferEncoding; maxSize?: number }): Promise<Result<string>> {
    try {
      const validatedPath = await this.validatePath(filePath);
      const stats = await fs.stat(validatedPath);
      
      const maxSize = options?.maxSize || this.config.maxFileSize;
      if (stats.size > maxSize) {
        return { success: false, error: { code: 'TOO_LARGE', message: `File exceeds ${maxSize} bytes`, path: filePath } };
      }

      const encoding = options?.encoding || this.config.defaultEncoding;
      const content = await fs.readFile(validatedPath, { encoding });

      logAction({ operation: 'read', path: filePath, size: stats.size });

      return { success: true, data: content as string };
    } catch (err: any) {
      return { success: false, error: this.toError(err, filePath) };
    }
  }

  async write(filePath: string, content: string, options?: { encoding?: BufferEncoding; create?: boolean }): Promise<Result<void>> {
    try {
      this.checkDangerous(filePath, 'write');
      const validatedPath = await this.validatePath(filePath);
      
      const encoding = options?.encoding || this.config.defaultEncoding;
      const createDirs = options?.create !== false;
      
      if (createDirs) {
        await fs.mkdir(path.dirname(validatedPath), { recursive: true });
      }

      await fs.writeFile(validatedPath, content, { encoding, flag: 'w' });

      logAction({ operation: 'write', path: filePath, size: content.length });

      return { success: true };
    } catch (err: any) {
      return { success: false, error: this.toError(err, filePath) };
    }
  }

  async append(filePath: string, content: string): Promise<Result<void>> {
    try {
      const validatedPath = await this.validatePath(filePath);
      
      await fs.appendFile(validatedPath, content);

      logAction({ operation: 'append', path: filePath, size: content.length });

      return { success: true };
    } catch (err: any) {
      return { success: false, error: this.toError(err, filePath) };
    }
  }

  async move(src: string, dest: string, options?: { overwrite?: boolean }): Promise<Result<void>> {
    try {
      this.checkDangerous(src, 'move');
      this.checkDangerous(dest, 'move');
      
      const srcValidated = await this.validatePath(src);
      const destValidated = await this.validatePath(dest);

      try {
        await fs.rename(srcValidated, destValidated);
      } catch (err: any) {
        if (err.code === 'EXDEV') {
          const content = await fs.readFile(srcValidated);
          await fs.writeFile(destValidated, content);
          await fs.unlink(srcValidated);
        } else {
          throw err;
        }
      }

      logAction({ operation: 'move', from: src, to: dest });

      return { success: true };
    } catch (err: any) {
      return { success: false, error: this.toError(err, src) };
    }
  }

  async delete(filePath: string, options?: { force?: boolean }): Promise<Result<void>> {
    try {
      this.checkDangerous(filePath, 'delete');
      const validatedPath = await this.validatePath(filePath);
      
      const stats = await fs.stat(validatedPath);
      if (stats.isDirectory()) {
        await fs.rm(validatedPath, { recursive: options?.force });
      } else {
        await fs.unlink(validatedPath);
      }

      logAction({ operation: 'delete', path: filePath });

      return { success: true };
    } catch (err: any) {
      return { success: false, error: this.toError(err, filePath) };
    }
  }

  async mkdir(dirPath: string, options?: { recursive?: boolean; mode?: number }): Promise<Result<void>> {
    try {
      this.checkDangerous(dirPath, 'mkdir');
      const validatedPath = await this.validatePath(dirPath);
      
      await fs.mkdir(validatedPath, { 
        recursive: options?.recursive !== false,
        mode: options?.mode 
      });

      logAction({ operation: 'mkdir', path: dirPath });

      return { success: true };
    } catch (err: any) {
      if (err.code === 'EEXIST') {
        return { success: true };
      }
      return { success: false, error: this.toError(err, dirPath) };
    }
  }

  async exists(filePath: string): Promise<boolean> {
    try {
      await fs.access(filePath);
      return true;
    } catch {
      return false;
    }
  }

  async stat(filePath: string): Promise<Result<any>> {
    try {
      const validatedPath = await this.validatePath(filePath);
      const stats = await fs.stat(validatedPath);
      return { 
        success: true, 
        data: {
          size: stats.size,
          isDirectory: stats.isDirectory(),
          isFile: stats.isFile(),
          created: stats.birthtime,
          modified: stats.mtime,
        }
      };
    } catch (err: any) {
      return { success: false, error: this.toError(err, filePath) };
    }
  }
}

export default FileSystemExecutor;
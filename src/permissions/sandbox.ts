import { spawn } from 'child_process';

export interface SandboxOptions {
  timeout?: number;
  memoryLimit?: number;
  allowedDirs?: string[];
  env?: Record<string, string>;
}

export interface SandboxResult {
  stdout: string;
  stderr: string;
  exitCode: number;
  timedOut: boolean;
  killed: boolean;
}

export class SandboxExecutor {
  private timeout: number;
  private memoryLimit: number;
  private allowedDirs: string[];
  private env: Record<string, string>;

  constructor(options: SandboxOptions = {}) {
    this.timeout = options.timeout || 30000;
    this.memoryLimit = options.memoryLimit || 512 * 1024 * 1024;
    this.allowedDirs = options.allowedDirs || [process.env.HOME || '/tmp', '/tmp'];
    this.env = {
      ...process.env,
      ...options.env,
      HOME: process.env.HOME || '/tmp',
      PATH: '/usr/local/bin:/usr/bin:/bin',
    };
  }

  async execute(command: string, args: string[] = []): Promise<SandboxResult> {
    return new Promise((resolve) => {
      let stdout = '';
      let stderr = '';
      let timedOut = false;
      let killed = false;

      const child = spawn(command, args, {
        cwd: this.allowedDirs[0],
        env: this.env,
        shell: false,
        stdio: ['ignore', 'pipe', 'pipe'],
      });

      const timer = setTimeout(() => {
        timedOut = true;
        killed = true;
        child.kill('SIGKILL');
      }, this.timeout);

      child.stdout?.on('data', (data) => {
        stdout += data.toString();
        if (stdout.length > this.memoryLimit) {
          killed = true;
          child.kill('SIGKILL');
        }
      });

      child.stderr?.on('data', (data) => {
        stderr += data.toString();
      });

      child.on('close', (code) => {
        clearTimeout(timer);
        resolve({
          stdout,
          stderr,
          exitCode: code ?? -1,
          timedOut,
          killed,
        });
      });

      child.on('error', (err) => {
        clearTimeout(timer);
        resolve({
          stdout: '',
          stderr: err.message,
          exitCode: -1,
          timedOut: false,
          killed: false,
        });
      });
    });
  }

  setAllowedDirs(dirs: string[]): void {
    this.allowedDirs = dirs;
  }

  addAllowedDir(dir: string): void {
    this.allowedDirs.push(dir);
  }
}

export default SandboxExecutor;
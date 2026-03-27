import { spawn, ChildProcess } from 'child_process';

export interface CommandResult {
  stdout: string;
  stderr: string;
  exitCode: number;
  timedOut: boolean;
}

export interface ExecuteOptions {
  cwd?: string;
  env?: Record<string, string>;
  timeout?: number;
}

export async function executeCommand(
  command: string | string[],
  options: ExecuteOptions = {}
): Promise<CommandResult> {
  // Use home directory as fallback if cwd doesn't exist
  let { cwd = process.env.HOME || '/tmp', env = process.env as Record<string, string>, timeout = 30000 } = options;
  
  // Ensure cwd exists
  try {
    const fs = await import('fs');
    if (!fs.existsSync(cwd)) {
      cwd = process.env.HOME || '/tmp';
    }
  } catch {
    cwd = process.env.HOME || '/tmp';
  }

  let args: string[];
  if (Array.isArray(command)) {
    args = command.slice(1);
    command = command[0];
  } else {
    args = command.split(' ').slice(1);
    command = command.split(' ')[0];
  }

  return new Promise((resolve) => {
    let stdout = '';
    let stderr = '';
    let timedOut = false;

    const child = spawn(command, args, {
      cwd,
      env,
      shell: false,
    });

    const timer = setTimeout(() => {
      timedOut = true;
      child.kill('SIGKILL');
    }, timeout);

    child.stdout?.on('data', (data) => {
      stdout += data.toString();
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
      });
    });

    child.on('error', (err) => {
      clearTimeout(timer);
      resolve({
        stdout: '',
        stderr: err.message,
        exitCode: -1,
        timedOut: false,
      });
    });
  });
}

export default { executeCommand };
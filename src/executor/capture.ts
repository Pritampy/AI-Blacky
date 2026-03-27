import { ChildProcess } from 'child_process';

export async function captureOutput(child: ChildProcess): Promise<{ stdout: string; stderr: string }> {
  let stdout = '';
  let stderr = '';

  const stdoutPromise = new Promise<string>((resolve) => {
    if (child.stdout) {
      child.stdout.on('data', (data) => {
        stdout += data.toString();
      });
      child.stdout.on('close', () => {
        resolve(stdout);
      });
    } else {
      resolve('');
    }
  });

  const stderrPromise = new Promise<string>((resolve) => {
    if (child.stderr) {
      child.stderr.on('data', (data) => {
        stderr += data.toString();
      });
      child.stderr.on('close', () => {
        resolve(stderr);
      });
    } else {
      resolve('');
    }
  });

  await Promise.all([stdoutPromise, stderrPromise]);

  return { stdout, stderr };
}

export async function getExitCode(child: ChildProcess): Promise<number> {
  return new Promise((resolve) => {
    child.on('close', (code) => {
      resolve(code ?? -1);
    });
  });
}

export default { captureOutput, getExitCode };
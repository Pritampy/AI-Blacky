export interface Task<T> {
  id: string;
  fn: () => Promise<T>;
}

export interface TaskResult<T> {
  id: string;
  success: boolean;
  data?: T;
  error?: Error;
}

export interface ParallelOptions {
  concurrency?: number;
  stopOnError?: boolean;
}

const DEFAULT_PARALLEL_OPTS: ParallelOptions = {
  concurrency: 5,
  stopOnError: false,
};

export async function executeParallel<T>(
  tasks: Task<T>[],
  options: ParallelOptions = {}
): Promise<TaskResult<T>[]> {
  const opts = { ...DEFAULT_PARALLEL_OPTS, ...options };
  const results: TaskResult<T>[] = new Array(tasks.length);
  
  const running: Promise<void>[] = [];
  let taskIndex = 0;

  const runTask = async (index: number, task: Task<T>): Promise<void> => {
    try {
      const data = await task.fn();
      results[index] = { id: task.id, success: true, data };
    } catch (err) {
      results[index] = { id: task.id, success: false, error: err as Error };
      
      if (opts.stopOnError) {
        throw err;
      }
    }
  };

  const spawnTask = async (): Promise<boolean> => {
    if (taskIndex >= tasks.length) return false;
    
    const index = taskIndex++;
    const task = tasks[index];
    
    const promise = runTask(index, task).catch(err => {
      if (opts.stopOnError) {
        console.error(`Task ${task.id} failed:`, err);
      }
    });
    
    running.push(promise);
    return true;
  };

  while (taskIndex < tasks.length || running.length > 0) {
    while (running.length < opts.concurrency! && taskIndex < tasks.length) {
      await spawnTask();
    }

    if (running.length > 0) {
      await Promise.race(running.map(p => p.then(() =>).catch(() =>)));
      
      for (let i = running.length - 1; i >= 0; i--) {
        const r = await running[i].then(() => true).catch(() => false);
        if (r) running.splice(i, 1);
      }
    }
  }

  await Promise.all(running);

  return results;
}

export default { executeParallel };
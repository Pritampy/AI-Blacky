import { executeCommand, CommandResult } from '../executor/shell.js';
import { FileSystemExecutor } from '../executor/filesystem.js';
import { logAction } from '../logging/audit.js';

export interface Action {
  id: string;
  type: string;
  command?: string;
  target?: string;
  content?: string;
  description: string;
  depends_on?: string[];
}

export interface WorkflowContext {
  cwd?: string;
  env?: Record<string, string>;
  timeout?: number;
  autoRollback?: boolean;
  onProgress?: (step: number, total: number, action: Action) => void;
  onStepComplete?: (result: StepResult) => void;
  onComplete?: (result: WorkflowResult) => void;
}

export interface StepResult {
  action: Action;
  result: any;
  error?: Error;
  duration: number;
}

export interface WorkflowResult {
  status: 'success' | 'failed' | 'cancelled';
  completedSteps: number;
  results: StepResult[];
}

const CRITICAL_ERRORS = ['ENOENT', 'EACCES', 'EPERM', 'ECONNREFUSED', 'DANGEROUS_OPERATION'];

export class WorkflowExecutor {
  private fs: FileSystemExecutor;

  constructor() {
    this.fs = new FileSystemExecutor();
  }

  private isCriticalError(error: Error): boolean {
    const code = (error as any).code;
    return CRITICAL_ERRORS.includes(code);
  }

  async execute(actions: Action[], context: WorkflowContext = {}): Promise<WorkflowResult> {
    const results: StepResult[] = [];
    const total = actions.length;

    for (let i = 0; i < actions.length; i++) {
      const action = actions[i];
      
      context.onProgress?.(i + 1, total, action);
      
      const startTime = Date.now();
      let stepResult: StepResult;

      try {
        const result = await this.executeAction(action, context);
        stepResult = {
          action,
          result,
          duration: Date.now() - startTime,
        };
      } catch (error) {
        stepResult = {
          action,
          result: null,
          error: error as Error,
          duration: Date.now() - startTime,
        };

        if (this.isCriticalError(error as Error) && context.autoRollback) {
          return {
            status: 'failed',
            completedSteps: i,
            results: [...results, stepResult],
          };
        }
      }

      results.push(stepResult);
      context.onStepComplete?.(stepResult);

      if (stepResult.error && context.autoRollback) {
        return {
          status: 'failed',
          completedSteps: i,
          results,
        };
      }
    }

    const failedSteps = results.filter(r => r.error).length;
    const status = failedSteps > 0 ? 'failed' : 'success';

    const finalResult: WorkflowResult = {
      status,
      completedSteps: results.length,
      results,
    };

    context.onComplete?.(finalResult);
    return finalResult;
  }

  private async executeAction(action: Action, context: WorkflowContext): Promise<any> {
    logAction({ workflow_action: action.type, target: action.target || action.command });

    switch (action.type) {
      case 'shell':
      case 'execute':
        return await executeCommand(action.command!, {
          cwd: context.cwd,
          env: context.env,
          timeout: context.timeout || 30000,
        });

      case 'read':
        const readResult = await this.fs.read(action.target!);
        if (!readResult.success) throw new Error(readResult.error?.message);
        return readResult.data;

      case 'write':
        const writeResult = await this.fs.write(action.target!, action.content || '');
        if (!writeResult.success) throw new Error(writeResult.error?.message);
        return { success: true };

      case 'mkdir':
        const mkdirResult = await this.fs.mkdir(action.target!);
        if (!mkdirResult.success) throw new Error(mkdirResult.error?.message);
        return { success: true };

      case 'delete':
        const deleteResult = await this.fs.delete(action.target!);
        if (!deleteResult.success) throw new Error(deleteResult.error?.message);
        return { success: true };

      case 'move':
        const moveResult = await this.fs.move(action.target!, action.content!);
        if (!moveResult.success) throw new Error(moveResult.error?.message);
        return { success: true };

      default:
        throw new Error(`Unknown action type: ${action.type}`);
    }
  }
}

export default WorkflowExecutor;
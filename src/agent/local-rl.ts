import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import { spawn } from 'child_process';

export interface RLConfig {
  modelPath: string;
  rewardModelPath: string;
  episodes: number;
  batchSize: number;
  learningRate: number;
  epsilon: number;
  gamma: number;
  epsilonDecay: number;
  minEpsilon: number;
}

export interface TrainingEpisode {
  id: number;
  state: string;
  action: string;
  reward: number;
  done: boolean;
  nextState?: string;
  timestamp: number;
}

export interface QEntry {
  count: number;
  totalReward: number;
  avgReward: number;
}

export interface ModelMetrics {
  totalEpisodes: number;
  successRate: number;
  avgReward: number;
  maxReward: number;
  lastUpdate: number;
  trainingHistory: { episode: number; successRate: number; avgReward: number }[];
}

export interface CommandPattern {
  command: string;
  frequency: number;
  successRate: number;
  avgExecutionTime: number;
}

export class LocalRLModel {
  private config: RLConfig;
  private modelDir: string;
  private episodes: TrainingEpisode[] = [];
  private episodeId = 0;
  private qTable: Record<string, Record<string, QEntry>> = {};
  private commandPatterns: Record<string, CommandPattern> = {};
  private metrics: ModelMetrics = {
    totalEpisodes: 0,
    successRate: 0,
    avgReward: 0,
    maxReward: 0,
    lastUpdate: 0,
    trainingHistory: [],
  };
  private pythonPath: string;
  private epsilon = 0.9;
  private gamma = 0.95;

  constructor(config?: Partial<RLConfig>) {
    this.modelDir = path.join(os.homedir(), '.ubuntu-ai-agent', 'rl-model');
    this.config = {
      modelPath: path.join(this.modelDir, 'model'),
      rewardModelPath: path.join(this.modelDir, 'rewards'),
      episodes: 100,
      batchSize: 32,
      learningRate: 0.1,
      epsilon: 0.9,
      gamma: 0.95,
      epsilonDecay: 0.995,
      minEpsilon: 0.05,
      ...config,
    };
    
    this.pythonPath = path.join(os.homedir(), '.local', 'whisper-venv', 'bin', 'python3');
    if (!fs.existsSync(this.pythonPath)) {
      this.pythonPath = 'python3';
    }
    
    this.ensureModelDir();
    this.loadAll();
  }

  private ensureModelDir(): void {
    if (!fs.existsSync(this.modelDir)) {
      fs.mkdirSync(this.modelDir, { recursive: true });
    }
    if (!fs.existsSync(this.config.rewardModelPath)) {
      fs.mkdirSync(this.config.rewardModelPath, { recursive: true });
    }
  }

  private loadAll(): void {
    this.loadMetrics();
    this.loadEpisodes();
    this.loadQTable();
    this.loadCommandPatterns();
  }

  private loadEpisodes(): void {
    const episodesPath = path.join(this.modelDir, 'episodes.json');
    if (fs.existsSync(episodesPath)) {
      try {
        const data = JSON.parse(fs.readFileSync(episodesPath, 'utf-8'));
        this.episodes = data;
        if (data.length > 0) {
          this.episodeId = Math.max(...data.map((e: TrainingEpisode) => e.id)) + 1;
        }
      } catch {}
    }
  }

  private saveEpisodes(): void {
    const episodesPath = path.join(this.modelDir, 'episodes.json');
    fs.writeFileSync(episodesPath, JSON.stringify(this.episodes, null, 2));
  }

  private loadMetrics(): void {
    const metricsPath = path.join(this.modelDir, 'metrics.json');
    if (fs.existsSync(metricsPath)) {
      try {
        const data = JSON.parse(fs.readFileSync(metricsPath, 'utf-8'));
        this.metrics = { ...this.metrics, ...data };
      } catch {}
    }
  }

  private saveMetrics(): void {
    const metricsPath = path.join(this.modelDir, 'metrics.json');
    fs.writeFileSync(metricsPath, JSON.stringify(this.metrics, null, 2));
  }

  private loadQTable(): void {
    const qPath = path.join(this.modelDir, 'qtable.json');
    if (fs.existsSync(qPath)) {
      try {
        this.qTable = JSON.parse(fs.readFileSync(qPath, 'utf-8'));
      } catch {}
    }
  }

  private saveQTable(): void {
    const qPath = path.join(this.modelDir, 'qtable.json');
    fs.writeFileSync(qPath, JSON.stringify(this.qTable, null, 2));
  }

  private loadCommandPatterns(): void {
    const patternsPath = path.join(this.modelDir, 'patterns.json');
    if (fs.existsSync(patternsPath)) {
      try {
        this.commandPatterns = JSON.parse(fs.readFileSync(patternsPath, 'utf-8'));
      } catch {}
    }
  }

  private saveCommandPatterns(): void {
    const patternsPath = path.join(this.modelDir, 'patterns.json');
    fs.writeFileSync(patternsPath, JSON.stringify(this.commandPatterns, null, 2));
  }

  private extractState(state: string): string {
    const words = state.toLowerCase().split(/\s+/);
    const keyCommands = ['npm', 'git', 'docker', 'node', 'python', 'cargo', 'make', 'pip', 'apt', 'curl', 'ls', 'cd', 'mkdir', 'rm', 'cp', 'mv', 'cat', 'grep', 'find', 'chmod', 'sudo'];
    const found = words.filter(w => keyCommands.includes(w));
    if (found.length > 0) {
      return found.slice(0, 2).join('_');
    }
    return words.slice(0, 3).join('_');
  }

  private calculateReward(action: string, result: string): number {
    let reward = 0;
    const resultLower = result.toLowerCase();
    const actionLower = action.toLowerCase();
    
    if (resultLower.includes('error') || resultLower.startsWith('error') || 
        resultLower.startsWith('exit 1') || resultLower.startsWith('exit 2') ||
        resultLower.startsWith('exit 127') || resultLower.includes('command not found') ||
        resultLower.includes('permission denied') || resultLower.includes('no such file')) {
      reward -= 1.5;
    } else if (result.startsWith('Exit 0:') || result.startsWith('Exit 0') || 
               (resultLower.includes('done') && !resultLower.includes('error'))) {
      reward += 2;
    } else if (result.startsWith('Exit 0') || result.includes('success')) {
      reward += 1.5;
    }
    
    if (result.trim().length > 0 && !resultLower.includes('error')) {
      reward += 0.3;
    }
    
    if (actionLower.includes('sudo')) {
      reward *= 0.9;
    }
    
    if (actionLower.includes('rm -rf') || actionLower.includes('rm -r')) {
      if (resultLower.includes('cannot remove') || resultLower.includes('operation not permitted')) {
        reward -= 0.5;
      }
    }
    
    return reward;
  }

  recordEpisode(state: string, action: string, result: string, done: boolean): void {
    if (!done) return;
    
    const reward = this.calculateReward(action, result);
    const extractedState = this.extractState(state);
    
    const episode: TrainingEpisode = {
      id: this.episodeId++,
      state: extractedState,
      action,
      reward,
      done,
      nextState: result.slice(0, 500),
      timestamp: Date.now(),
    };
    
    this.episodes.push(episode);
    
    this.updateQTable(extractedState, action, reward);
    this.updateCommandPattern(action, reward);
    
    this.metrics.totalEpisodes++;
    this.metrics.maxReward = Math.max(this.metrics.maxReward, reward);
    
    const rewards = this.episodes.map(e => e.reward);
    this.metrics.avgReward = rewards.reduce((a, b) => a + b, 0) / rewards.length;
    this.metrics.successRate = this.episodes.filter(e => e.reward > 0).length / this.episodes.length;
    this.metrics.lastUpdate = Date.now();
    
    if (this.metrics.totalEpisodes % 50 === 0) {
      this.metrics.trainingHistory.push({
        episode: this.metrics.totalEpisodes,
        successRate: this.metrics.successRate,
        avgReward: this.metrics.avgReward,
      });
      if (this.metrics.trainingHistory.length > 20) {
        this.metrics.trainingHistory = this.metrics.trainingHistory.slice(-20);
      }
    }
    
    this.saveMetrics();
    this.saveQTable();
    this.saveCommandPatterns();
    
    if (this.episodes.length > 2000) {
      this.episodes = this.episodes.slice(-1000);
    }
  }

  private updateQTable(state: string, action: string, reward: number): void {
    if (!this.qTable[state]) {
      this.qTable[state] = {};
    }
    if (!this.qTable[state][action]) {
      this.qTable[state][action] = { count: 0, totalReward: 0, avgReward: 0 };
    }
    
    const entry = this.qTable[state][action];
    entry.count++;
    entry.totalReward += reward;
    entry.avgReward = entry.totalReward / entry.count;
  }

  private updateCommandPattern(action: string, reward: number): void {
    const cmdKey = action.split(' ')[0];
    if (!this.commandPatterns[cmdKey]) {
      this.commandPatterns[cmdKey] = {
        command: cmdKey,
        frequency: 0,
        successRate: 0,
        avgExecutionTime: 0,
      };
    }
    
    const pattern = this.commandPatterns[cmdKey];
    const oldFreq = pattern.frequency;
    pattern.frequency++;
    pattern.successRate = (pattern.successRate * oldFreq + (reward > 0 ? 1 : 0)) / pattern.frequency;
  }

  getMetrics(): ModelMetrics {
    return { ...this.metrics };
  }

  getCommandPatterns(): CommandPattern[] {
    return Object.values(this.commandPatterns)
      .sort((a, b) => b.frequency - a.frequency)
      .slice(0, 20);
  }

  getTrainingHistory(): { episode: number; successRate: number; avgReward: number }[] {
    return this.metrics.trainingHistory;
  }

  async train(): Promise<void> {
    if (this.metrics.totalEpisodes < 10) {
      console.log('Not enough episodes for training');
      return;
    }

    console.log(`Training on ${this.episodes.length} episodes with Q-learning...`);

    const episodesPath = path.join(this.modelDir, 'training-data.json');
    const trainingData = {
      episodes: this.episodes.slice(-200),
      qTable: this.qTable,
      metrics: {
        totalEpisodes: this.metrics.totalEpisodes,
        successRate: this.metrics.successRate,
        avgReward: this.metrics.avgReward,
      },
      config: {
        learningRate: this.config.learningRate,
        gamma: this.gamma,
      }
    };
    fs.writeFileSync(episodesPath, JSON.stringify(trainingData));
    const dataPathEscaped = episodesPath.replace(/\\/g, '\\\\');

    const trainScript = `
import json
from pathlib import Path

data = json.loads(Path("${dataPathEscaped}").read_text())
episodes = data["episodes"]
q_table = data["qTable"]
total_episodes = data["metrics"]["totalEpisodes"]
success_rate = data["metrics"]["successRate"]
avg_reward = data["metrics"]["avgReward"]
lr = data["config"]["learningRate"]
model_dir = "${this.modelDir.replace(/\\/g, '\\\\')}"

states = [e["state"] for e in episodes]
actions = [e["action"] for e in episodes]
rewards = [e["reward"] for e in episodes]

for state, action, reward in zip(states, actions, rewards):
    if state not in q_table:
        q_table[state] = {}
    if action not in q_table[state]:
        q_table[state][action] = {"count": 0, "totalReward": 0, "avgReward": 0}
    
    entry = q_table[state][action]
    old_q = entry.get("avgReward", 0)
    new_q = old_q + lr * (reward - old_q)
    entry["avgReward"] = new_q
    entry["count"] = entry.get("count", 0) + 1
    entry["totalReward"] = entry.get("totalReward", 0) + reward

state_freq = {}
for s in states:
    state_freq[s] = state_freq.get(s, 0) + 1

action_scores = {}
for a, r in zip(actions, rewards):
    action_scores[a] = action_scores.get(a, 0) + r

best_actions = {}
for state in state_freq:
    if state in q_table:
        state_actions = q_table[state]
        if state_actions:
            best = max(state_actions.items(), key=lambda x: x[1].get("avgReward", 0))
            best_actions[state] = {"action": best[0], "score": best[1].get("avgReward", 0), "count": best[1].get("count", 0)}

Path(model_dir).joinpath("policy.json").write_text(json.dumps({
    "state_freq": state_freq,
    "action_scores": action_scores,
    "best_actions": best_actions,
    "total_episodes": total_episodes,
    "success_rate": success_rate,
    "avg_reward": avg_reward,
    "q_table": {k: {ak: av.get("avgReward", 0) for ak, av in v.items()} for k, v in q_table.items()}
}))

print(f"Training complete. Q-table updated with {len(q_table)} states.")
`;

    return new Promise((resolve) => {
      const proc = spawn(this.pythonPath, ['-c', trainScript], { shell: false });
      let output = '';
      proc.stdout.on('data', (data) => { output += data.toString(); });
      proc.stderr.on('data', (data) => { output += data.toString(); });
      proc.on('close', () => {
        console.log(output);
        this.loadQTable();
        resolve();
      });
      proc.on('error', (err) => {
        console.error('Training error:', err);
        resolve();
      });
    });
  }

  suggestCommand(state: string): string | null {
    const extractedState = this.extractState(state);
    
    if (Math.random() < this.epsilon && this.epsilon > this.config.minEpsilon) {
      this.epsilon *= this.config.epsilonDecay;
      if (this.epsilon < this.config.minEpsilon) {
        this.epsilon = this.config.minEpsilon;
      }
    }
    
    if (Math.random() < this.epsilon && this.metrics.totalEpisodes < 50) {
      return this.getExploratoryCommand(state);
    }
    
    const policyPath = path.join(this.modelDir, 'policy.json');
    if (!fs.existsSync(policyPath)) {
      return this.getExploratoryCommand(state);
    }
    
    try {
      const policy = JSON.parse(fs.readFileSync(policyPath, 'utf-8'));
      const bestActions = policy.best_actions || {};
      
      if (bestActions[extractedState]) {
        return bestActions[extractedState].action;
      }
      
      const stateWords = extractedState.split('_');
      for (const [stateKey, data] of Object.entries(bestActions)) {
        if (stateWords.some(w => stateKey.includes(w))) {
          return (data as any).action;
        }
      }
    } catch {}
    
    return this.getExploratoryCommand(state);
  }

  private getExploratoryCommand(state: string): string | null {
    const stateLower = state.toLowerCase();
    
    const patterns: [RegExp, string][] = [
      [/\bnpm\b.*install/i, 'npm install '],
      [/\bnpm\b.*run/i, 'npm run '],
      [/\bgit\b/i, 'git status'],
      [/\bdocker\b.*run/i, 'docker ps'],
      [/\bdocker\b/i, 'docker images'],
      [/\bnode\b/i, 'node -v'],
      [/\bpython\b/i, 'python3 --version'],
      [/\bcargo\b/i, 'cargo build'],
      [/\bmkdir\b/i, 'mkdir -p '],
      [/\bls\b/i, 'ls -la'],
      [/\bfind\b/i, 'find . -name "'],
      [/\bgrep\b/i, 'grep -r "'],
      [/\bcat\b/i, 'cat '],
      [/\bchmod\b/i, 'chmod +x '],
      [/\bsudo\b/i, 'sudo '],
    ];
    
    for (const [pattern, cmd] of patterns) {
      if (pattern.test(stateLower)) {
        return cmd;
      }
    }
    
    return null;
  }

  isReady(): boolean {
    return this.metrics.totalEpisodes >= 10;
  }

  getEpsilon(): number {
    return this.epsilon;
  }

  setEpsilon(epsilon: number): void {
    this.epsilon = Math.max(this.config.minEpsilon, Math.min(1, epsilon));
  }

  getConfig(): RLConfig {
    return { ...this.config };
  }

  updateConfig(newConfig: Partial<RLConfig>): void {
    this.config = { ...this.config, ...newConfig };
  }

  reset(): void {
    this.episodes = [];
    this.episodeId = 0;
    this.qTable = {};
    this.commandPatterns = {};
    this.epsilon = 0.9;
    this.metrics = {
      totalEpisodes: 0,
      successRate: 0,
      avgReward: 0,
      maxReward: 0,
      lastUpdate: 0,
      trainingHistory: [],
    };
    this.saveMetrics();
    this.saveQTable();
    this.saveCommandPatterns();
    
    const policyPath = path.join(this.modelDir, 'policy.json');
    if (fs.existsSync(policyPath)) {
      fs.unlinkSync(policyPath);
    }
  }

  exportModel(): string {
    return JSON.stringify({
      qTable: this.qTable,
      metrics: this.metrics,
      patterns: this.commandPatterns,
    }, null, 2);
  }

  importModel(data: string): boolean {
    try {
      const parsed = JSON.parse(data);
      if (parsed.qTable) this.qTable = parsed.qTable;
      if (parsed.metrics) this.metrics = { ...this.metrics, ...parsed.metrics };
      if (parsed.patterns) this.commandPatterns = parsed.patterns;
    this.saveMetrics();
    this.saveEpisodes();
    this.saveQTable();
      this.saveCommandPatterns();
      return true;
    } catch {
      return false;
    }
  }
}

export const localModel = new LocalRLModel();

export default localModel;

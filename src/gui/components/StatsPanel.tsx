import React, { useState, useEffect } from 'react';

interface RLMetrics {
  totalEpisodes: number;
  successRate: number;
  avgReward: number;
  maxReward: number;
  lastUpdate: number;
}

interface TrainingHistory {
  episode: number;
  successRate: number;
  avgReward: number;
}

interface CommandPattern {
  command: string;
  frequency: number;
  successRate: number;
}

interface RLConfig {
  learningRate: number;
  epsilon: number;
  batchSize: number;
  gamma: number;
  epsilonDecay: number;
  minEpsilon: number;
}

interface MemoryStats {
  total: number;
  byType: Record<string, number>;
}

interface StatsData {
  rlEpisodes: number;
  rlSuccessRate: number;
  rlAvgReward: number;
  rlMaxReward: number;
  rlLastUpdate: number;
  rlTrainingHistory: TrainingHistory[];
  rlCommandPatterns: CommandPattern[];
  rlEpsilon: number;
  rlConfig: RLConfig;
  memoryTotal: number;
  memoryByType: Record<string, number>;
  recentCommands: string[];
}

export function StatsPanel() {
  const [isOpen, setIsOpen] = useState(false);
  const [stats, setStats] = useState<StatsData | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [showConfig, setShowConfig] = useState(false);
  const [config, setConfig] = useState<RLConfig | null>(null);

  const loadStats = async () => {
    try {
      const data = await window.electronAPI.getStats();
      setStats(data);
      setConfig(data.rlConfig);
    } catch (err) {
      console.error('Failed to load stats:', err);
    }
  };

  const handleTrain = async () => {
    setIsLoading(true);
    try {
      await window.electronAPI.trainRL();
      await loadStats();
    } catch {}
    setIsLoading(false);
  };

  const handleReset = async () => {
    setIsLoading(true);
    try {
      await window.electronAPI.resetRL();
      await loadStats();
    } catch {}
    setIsLoading(false);
  };

  const handleConfigChange = async (key: keyof RLConfig, value: number) => {
    if (!config) return;
    const newConfig = { ...config, [key]: value };
    setConfig(newConfig);
    try {
      await window.electronAPI.updateRLConfig({ [key]: value });
    } catch {}
  };

  const handleExport = async () => {
    try {
      const data = await window.electronAPI.exportRLModel();
      const blob = new Blob([data], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'rl-model.json';
      a.click();
      URL.revokeObjectURL(url);
    } catch {}
  };

  useEffect(() => {
    if (isOpen) loadStats();
  }, [isOpen]);

  if (!isOpen) {
    return (
      <button className="stats-btn" onClick={() => setIsOpen(true)}>
        📊 Stats
      </button>
    );
  }

  const episodes = stats?.rlEpisodes ?? 0;
  const canTrain = !isLoading && episodes >= 10;

  const successPercent = stats ? (stats.rlSuccessRate * 100).toFixed(1) : '0';

  return (
    <div className="stats-overlay" onClick={() => setIsOpen(false)}>
      <div className="stats-panel stats-panel--wide" onClick={e => e.stopPropagation()}>
        <div className="stats-header">
          <h2>📊 Learning Statistics</h2>
          <button className="stats-close" onClick={() => setIsOpen(false)}>×</button>
        </div>

        <div className="stats-content">
          <section className="stats-section">
            <h3>🤖 RL Model Performance</h3>
            <div className="stats-grid stats-grid--4col">
              <div className="stat-card">
                <div className="stat-value">{stats?.rlEpisodes || 0}</div>
                <div className="stat-label">Total Episodes</div>
              </div>
              <div className="stat-card">
                <div className="stat-value">{successPercent}%</div>
                <div className="stat-label">Success Rate</div>
                <div className="stat-bar">
                  <div className="stat-bar-fill" style={{ width: `${successPercent}%` }} />
                </div>
              </div>
              <div className="stat-card">
                <div className="stat-value">{(stats?.rlAvgReward || 0).toFixed(2)}</div>
                <div className="stat-label">Avg Reward</div>
              </div>
              <div className="stat-card">
                <div className="stat-value">{(stats?.rlMaxReward || 0).toFixed(2)}</div>
                <div className="stat-label">Max Reward</div>
              </div>
            </div>
            <div className="stat-row">
              <span className="stat-label">Exploration Rate (ε): {(stats?.rlEpsilon || 0).toFixed(3)}</span>
              <div className="stat-bar stat-bar--small">
                <div className="stat-bar-fill" style={{ width: `${(stats?.rlEpsilon || 0) * 100}%`, background: 'var(--accent-blue)' }} />
              </div>
            </div>
            {stats?.rlLastUpdate ? (
              <p className="stat-note">Last trained: {new Date(stats.rlLastUpdate).toLocaleString()}</p>
            ) : (
              <p className="stat-note">Not trained yet</p>
            )}
          </section>

          {stats && stats.rlTrainingHistory.length > 1 && (
            <section className="stats-section">
              <h3>📈 Learning Progress</h3>
              <div className="learning-chart">
                <div className="chart-bars">
                  {stats.rlTrainingHistory.map((h, i) => (
                    <div key={i} className="chart-bar-container" title={`Ep: ${h.episode}, SR: ${(h.successRate * 100).toFixed(0)}%`}>
                      <div 
                        className="chart-bar" 
                        style={{ height: `${Math.max(5, h.successRate * 100)}%` }}
                      />
                    </div>
                  ))}
                </div>
                <div className="chart-labels">
                  <span>Ep {stats.rlTrainingHistory[0]?.episode || 0}</span>
                  <span>Ep {stats.rlTrainingHistory[stats.rlTrainingHistory.length - 1]?.episode || 0}</span>
                </div>
              </div>
            </section>
          )}

          <section className="stats-section">
            <h3>💾 Memory Statistics</h3>
            <div className="stats-grid stats-grid--2col">
              <div className="stat-card">
                <div className="stat-value">{stats?.memoryTotal || 0}</div>
                <div className="stat-label">Total Memories</div>
              </div>
              {stats?.rlCommandPatterns && stats.rlCommandPatterns.length > 0 && (
                <div className="stat-card">
                  <div className="stat-value">{stats.rlCommandPatterns.length}</div>
                  <div className="stat-label">Commands Learned</div>
                </div>
              )}
            </div>
          </section>

          {stats?.rlCommandPatterns && stats.rlCommandPatterns.length > 0 && (
            <section className="stats-section">
              <h3>📝 Top Commands</h3>
              <div className="command-patterns">
                {stats.rlCommandPatterns.slice(0, 8).map((p, i) => (
                  <div key={i} className="pattern-item">
                    <span className="pattern-rank">#{i + 1}</span>
                    <code className="pattern-command">{p.command}</code>
                    <span className="pattern-freq">×{p.frequency}</span>
                    <span className={`pattern-success ${p.successRate > 0.5 ? 'pattern-success--high' : ''}`}>
                      {(p.successRate * 100).toFixed(0)}%
                    </span>
                  </div>
                ))}
              </div>
            </section>
          )}

          <section className="stats-section">
            <div className="section-header">
              <h3>⚙️ Training Configuration</h3>
              <button className="config-toggle" onClick={() => setShowConfig(!showConfig)}>
                {showConfig ? '▼' : '▶'}
              </button>
            </div>
            {showConfig && config && (
              <div className="config-form">
                <div className="config-row">
                  <label>Learning Rate (α):</label>
                  <input
                    type="range"
                    min="0.01"
                    max="0.5"
                    step="0.01"
                    value={config.learningRate}
                    onChange={e => handleConfigChange('learningRate', parseFloat(e.target.value))}
                  />
                  <span>{config.learningRate.toFixed(3)}</span>
                </div>
                <div className="config-row">
                  <label>Initial Exploration (ε):</label>
                  <input
                    type="range"
                    min="0.1"
                    max="1.0"
                    step="0.05"
                    value={config.epsilon}
                    onChange={e => handleConfigChange('epsilon', parseFloat(e.target.value))}
                  />
                  <span>{config.epsilon.toFixed(2)}</span>
                </div>
                <div className="config-row">
                  <label>Discount Factor (γ):</label>
                  <input
                    type="range"
                    min="0.5"
                    max="0.99"
                    step="0.01"
                    value={config.gamma}
                    onChange={e => handleConfigChange('gamma', parseFloat(e.target.value))}
                  />
                  <span>{config.gamma.toFixed(2)}</span>
                </div>
                <div className="config-row">
                  <label>Batch Size:</label>
                  <input
                    type="range"
                    min="8"
                    max="128"
                    step="8"
                    value={config.batchSize}
                    onChange={e => handleConfigChange('batchSize', parseInt(e.target.value))}
                  />
                  <span>{config.batchSize}</span>
                </div>
              </div>
            )}
          </section>

          <section className="stats-section">
            <h3>⚡ Actions</h3>
            <div className="stats-actions stats-actions--4col">
              <button 
                className="stats-action-btn" 
                onClick={handleTrain}
                disabled={!canTrain}
              >
                {isLoading ? '⏳' : '🚀'} Train
              </button>
              <button 
                className="stats-action-btn stats-action-btn--secondary"
                onClick={handleExport}
                disabled={isLoading || episodes === 0}
              >
                💾 Export
              </button>
              <button 
                className="stats-action-btn stats-action-btn--danger"
                onClick={handleReset}
                disabled={isLoading}
              >
                🗑️ Reset
              </button>
            </div>
            {episodes < 10 && (
              <p className="stat-note">Need 10+ episodes to train (currently {episodes})</p>
            )}
          </section>

          <section className="stats-section">
            <h3>🧠 How Learning Works</h3>
            <div className="learning-tip">
              <p><strong>Q-Learning:</strong> Each command creates a state-action pair with reward</p>
              <p><strong>Exploration (ε):</strong> Random exploration vs exploiting learned knowledge</p>
              <p><strong>Discount (γ):</strong> Values future rewards (0.95 = 95% weight on next step)</p>
              <p><strong>Success Rate:</strong> Percentage of commands that executed without errors</p>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

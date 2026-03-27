import React, { useState, useEffect } from 'react';

interface ModelInfo {
  id: string;
  name: string;
  context_length: number;
  supports_functions: boolean;
  isFree: boolean;
  category?: 'brain' | 'fast' | 'coding' | 'longctx';
}

interface ModelSelectorProps {
  currentModel?: string;
  currentFastModel?: string;
  currentCodingModel?: string;
}

const categoryLabels: Record<string, { label: string; desc: string }> = {
  brain: { label: '🧠 Brain', desc: 'Complex reasoning & planning' },
  fast: { label: '⚡ Fast', desc: 'Quick commands & execution' },
  coding: { label: '💻 Coding', desc: 'Code writing & debugging' },
};

export function ModelSelector({ currentModel, currentFastModel, currentCodingModel }: ModelSelectorProps) {
  const [activeTab, setActiveTab] = useState<'brain' | 'fast' | 'coding'>('brain');
  const [isOpen, setIsOpen] = useState(false);
  const [models, setModels] = useState<ModelInfo[]>([]);
  const [selected, setSelected] = useState({
    brain: currentModel || '',
    fast: currentFastModel || '',
    coding: currentCodingModel || '',
  });

  useEffect(() => {
    window.electronAPI.getModels().then((data) => {
      setModels(data.models as ModelInfo[]);
      setSelected({
        brain: data.selectedModelId,
        fast: data.selectedFastModelId,
        coding: data.selectedCodingModelId,
      });
    });
  }, []);

  const handleSelect = async (modelId: string) => {
    setSelected(prev => ({ ...prev, [activeTab]: modelId }));
    setIsOpen(false);
    await window.electronAPI.setModelType(activeTab, modelId);
  };

  const filteredModels = models.filter(m => m.category === activeTab || !m.category);
  const currentSelection = models.find(m => m.id === selected[activeTab]);

  return (
    <div className="model-selector">
      <button
        className="model-selector__trigger"
        onClick={() => setIsOpen(!isOpen)}
      >
        <span className="model-selector__icon">
          {activeTab === 'brain' ? '🧠' : activeTab === 'fast' ? '⚡' : '💻'}
        </span>
        <span className="model-selector__value">
          {currentSelection?.name || 'Select'}
        </span>
        <span className="model-selector__arrow">{isOpen ? '▲' : '▼'}</span>
      </button>
      
      {isOpen && (
        <div className="model-selector__dropdown">
          <div className="model-selector__tabs">
            {(['brain', 'fast', 'coding'] as const).map(tab => (
              <button
                key={tab}
                className={`model-selector__tab ${activeTab === tab ? 'model-selector__tab--active' : ''}`}
                onClick={() => setActiveTab(tab)}
              >
                {categoryLabels[tab].label}
              </button>
            ))}
          </div>
          
          <div className="model-selector__options">
            {filteredModels.map(model => (
              <button
                key={model.id}
                className={`model-selector__option ${model.id === selected[activeTab] ? 'model-selector__option--selected' : ''}`}
                onClick={() => handleSelect(model.id)}
              >
                <span className="model-selector__option-name">{model.name}</span>
                <span className="model-selector__option-meta">
                  {model.isFree && <span className="model-selector__badge">Free</span>}
                  <span className="model-selector__context">{model.context_length.toLocaleString()} ctx</span>
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
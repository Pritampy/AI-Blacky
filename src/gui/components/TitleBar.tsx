import React from 'react';

interface TitleBarProps {
  mode?: string;
}

export function TitleBar({ mode = 'normal' }: TitleBarProps) {
  const handleMinimize = () => window.electronAPI.windowMinimize();
  const handleMaximize = () => window.electronAPI.windowMaximize();
  const handleClose = () => window.electronAPI.windowClose();

  return (
    <div className={`title-bar ${mode !== 'normal' ? `title-bar--${mode}` : ''}`}>
      <div className="title-bar__title">
        <img src="./app_icon.png" alt="" className="title-bar__icon" />
        UBUNTU AI AGENT
        {mode !== 'normal' && <span className="title-bar__mode-badge">{mode.toUpperCase()} MODE</span>}
      </div>
      <div className="title-bar__controls">
        <button
          className="title-bar__btn title-bar__btn--minimize"
          onClick={handleMinimize}
          title="Minimize"
        />
        <button
          className="title-bar__btn title-bar__btn--maximize"
          onClick={handleMaximize}
          title="Maximize"
        />
        <button
          className="title-bar__btn title-bar__btn--close"
          onClick={handleClose}
          title="Close"
        />
      </div>
    </div>
  );
}

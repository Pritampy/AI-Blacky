import React, { useEffect } from 'react';
import type { ChatMessage } from '../hooks/useChat';

interface MessageBubbleProps {
  message: ChatMessage;
}

const IMAGE_EXTENSIONS = ['.png', '.jpg', '.jpeg', '.gif', '.bmp', '.webp', '.svg', '.ico'];

function extractImagePaths(content: string): string[] {
  const imagePaths: string[] = [];
  const pathRegex = /\/[\w\-\.\/]+\.(png|jpg|jpeg|gif|bmp|webp|svg|ico)/gi;
  const matches = content.match(pathRegex);
  if (matches) {
    return [...new Set(matches)];
  }
  return [];
}

function handleFileClick(e: MouseEvent) {
  const target = e.target as HTMLElement;
  if (target.classList.contains('file-open-link')) {
    e.preventDefault();
    const filePath = target.getAttribute('data-path');
    if (filePath) {
      window.electronAPI.openFile(filePath);
    }
  }
}

export function MessageBubble({ message }: MessageBubbleProps) {
  const roleClass =
    message.role === 'user'
      ? 'message--user'
      : message.role === 'error'
        ? 'message--error'
        : 'message--ai';

  const label =
    message.role === 'user'
      ? 'You'
      : message.role === 'error'
        ? 'Error'
        : 'AI';

  const imagePaths = message.role === 'ai' ? extractImagePaths(message.content) : [];

  useEffect(() => {
    document.addEventListener('click', handleFileClick);
    return () => document.removeEventListener('click', handleFileClick);
  }, []);

  return (
    <div className={`message ${roleClass}`}>
      <div className="message__label">{label}</div>
      <div className="message__content" dangerouslySetInnerHTML={{ __html: formatMarkdown(message.content) }} />
      {imagePaths.length > 0 && (
        <div className="message__images">
          {imagePaths.map((path, i) => (
            <div key={i} className="message__image-container">
              <img 
                src={`file://${path}`} 
                alt={path.split('/').pop()} 
                className="message__image"
                onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }}
              />
              <div className="message__image-path">{path}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function formatMarkdown(content: string): string {
  let html = content;

  // Handle [OPEN_FILE]path - clickable file links
  html = html.replace(/\[OPEN_FILE\]([^\n]+)/g, '<a href="#" class="file-open-link" data-path="$1">Click to open</a>');

  // Code blocks
  html = html.replace(/```(\w*)\n?([\s\S]*?)```/g, '<pre><code>$2</code></pre>');

  // Inline code
  html = html.replace(/`([^`]+)`/g, '<code>$1</code>');

  // Bold **text** or __text__
  html = html.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  html = html.replace(/__([^_]+)__/g, '<strong>$1</strong>');

  // Italic *text* or _text_
  html = html.replace(/\*([^*]+)\*/g, '<em>$1</em>');
  html = html.replace(/_([^_]+)_/g, '<em>$1</em>');

  // Numbered lists (1. 2. 3.)
  html = html.replace(/^(\d+)\.\s+(.+)$/gm, '<li>$2</li>');
  html = html.replace(/(<li>.*<\/li>\n?)+/g, '<ol>$&</ol>');

  // Bullet lists (- or *)
  html = html.replace(/^[-*]\s+(.+)$/gm, '<li>$1</li>');

  // Headings (# ## ###)
  html = html.replace(/^### (.+)$/gm, '<h4>$1</h4>');
  html = html.replace(/^## (.+)$/gm, '<h3>$1</h3>');
  html = html.replace(/^# (.+)$/gm, '<h2>$1</h2>');

  // Line breaks
  html = html.replace(/\n\n/g, '</p><p>');
  html = html.replace(/\n/g, '<br>');

  return `<p>${html}</p>`;
}
